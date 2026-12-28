"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonState, countdown, errorMessage } from "@/lib/drop";
import { createClient } from "@/lib/supabase/client";

async function fetchDrop() {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getSession();
  const { data: drop, error } = await supabase
    .from("drops")
    .select("id, name, opens_at, stock, reserved")
    .order("opens_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;

  let mine = false;
  if (drop && auth.session) {
    // Filtered by user, because admins can see everyone's reservations.
    const result = await supabase
      .from("reservations")
      .select("id")
      .eq("drop_id", drop.id)
      .eq("user_id", auth.session.user.id)
      .maybeSingle();
    if (result.error) throw result.error;
    mine = Boolean(result.data);
  }
  return { drop, mine, loggedIn: Boolean(auth.session) };
}

const BUTTON =
  "block w-full rounded-full border border-[#efe6f5] bg-[#efe6f5] p-3 short:p-2.5 text-center font-medium text-[#16111f] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffd58a] disabled:border-[#efe6f5]/50 disabled:bg-[#16111f]/60 disabled:text-[#efe6f5]";

// onDrop gets each fresh drop. last: the panel is in the last scene, which always shows the count.
export default function Drop({ onDrop, last }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const latest = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async () => {
    const id = ++latest.current;
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timed out")), 8000);
      });
      const result = await Promise.race([fetchDrop(), timeout]);
      if (id !== latest.current) return; // a newer load has started
      setNow(Date.now());
      setData(result);
      onDrop(result.drop);
      setFailed(false);
    } catch (error) {
      console.error("Drop load error:", error.code, error.message);
      if (id === latest.current) setFailed(true);
    } finally {
      clearTimeout(timer);
    }
  }, [onDrop]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") load();
    };
    const first = setTimeout(load);
    const poll = setInterval(refresh, 10_000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", refresh);
      // Next.js keeps this page alive when you leave it, so drop the old message.
      setMessage("");
    };
  }, [load]);

  // Switch the button and reload the moment the drop opens.
  const opensAt = data?.drop?.opens_at;
  useEffect(() => {
    const wait = Date.parse(opensAt) - Date.now();
    // Longer waits overflow setTimeout; the 10-second reload covers them.
    if (!(wait > 0 && wait < 2 ** 31 - 100)) return;
    const timer = setTimeout(() => {
      setNow(Date.now());
      load();
    }, wait + 50);
    return () => clearTimeout(timer);
  }, [opensAt, load]);

  async function reserve() {
    // A ref, because a second click can arrive before the button is disabled.
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const { error } = await createClient().rpc("reserve", { p_drop_id: data.drop.id });
      setMessage(error ? errorMessage(error) : "Your bottle is reserved.");
      await load();
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (!data) {
    return failed ? (
      <p role="alert">We can&apos;t reach the database right now. We&apos;ll keep trying.</p>
    ) : (
      <p>Loading…</p>
    );
  }

  const { drop, mine, loggedIn } = data;
  const state = drop && buttonState({ drop, mine, loggedIn, now });
  const opensIn = drop ? Date.parse(drop.opens_at) - now : 0;

  return (
    <div className="flex flex-col gap-3 short:gap-1">
      {failed && <p role="alert">Couldn&apos;t refresh. What you see may be out of date.</p>}
      {!drop ? (
        <p>There are no drops yet. Check back soon.</p>
      ) : (
        <>
          <h2 className="text-lg font-medium">{drop.name}</h2>
          {opensIn > 0 && <p className="text-xl tabular-nums short:text-base">Opens in {countdown(opensIn)}</p>}
          {(last || opensIn <= 0) && (
            <p className="text-xl tabular-nums short:text-base">
              {drop.stock - drop.reserved} of {drop.stock} bottles left
            </p>
          )}
          {last && state !== "reserved" && state !== "sold_out" && (
            <p className="text-balance">{state !== "opens_soon" && "Reserve yours now. "}There is nothing to pay today.</p>
          )}
          {state === "login" ? (
            <Link className={BUTTON} href="/login?next=/">
              Log in to reserve
            </Link>
          ) : (
            <button className={BUTTON} onClick={reserve} disabled={state !== "reserve" || pending}>
              {
                {
                  opens_soon: "Opens soon",
                  reserve: pending ? "Reserving…" : "Reserve",
                  reserved: "Reserved",
                  sold_out: "Sold out",
                }[state]
              }
            </button>
          )}
        </>
      )}
      <p role="status" className="min-h-6">{message}</p>
    </div>
  );
}
