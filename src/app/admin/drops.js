"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { fromLocalInput, parseStock, saveError, toLocalInput } from "@/lib/admin";
import { createClient } from "@/lib/supabase/client";

const INPUT = "rounded border p-3";

const subscribe = () => () => {};

function when(iso) {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

// Adds a drop, or edits the one given.
function DropForm({ drop }) {
  const router = useRouter();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  // onSubmit, not action, so what was typed stays put when saving fails.
  async function save(event) {
    event.preventDefault();
    // A second click would add the drop twice.
    if (busy.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name")).trim();
    const stock = parseStock(fields.get("stock"));
    const opens = String(fields.get("opens_at"));
    const opensAt = fromLocalInput(opens);
    if (!name) return setMessage("Enter a name.");
    if (!opensAt) return setMessage("Enter the opening date and time.");
    if (stock === null) return setMessage("Stock must be a whole number, 0 or more.");

    const values = { name, stock };
    // An unchanged time is not sent: the input drops seconds.
    if (!drop || opens !== toLocalInput(drop.opens_at)) values.opens_at = opensAt;

    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const table = createClient().from("drops");
      const query = drop ? table.update(values).eq("id", drop.id) : table.insert(values);
      // Rows the database rules hide are skipped without an error, so ask for them back.
      const { data, error } = await query.select("id");
      if (error) setMessage(saveError(error));
      else if (data.length === 0) setMessage("Not saved. Log in as an admin and try again.");
      else {
        setMessage(drop ? "Saved." : "Drop added.");
        if (!drop) form.reset();
      }
      // Also after a failure, so the reserved count is up to date.
      router.refresh();
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        Name
        <input className={INPUT} name="name" defaultValue={drop?.name} required />
      </label>
      <label className="flex flex-col gap-1">
        Opening time
        <input
          className={INPUT}
          type="datetime-local"
          name="opens_at"
          defaultValue={drop && toLocalInput(drop.opens_at)}
          required
        />
      </label>
      <label className="flex flex-col gap-1">
        Stock
        <input
          className={INPUT}
          type="number"
          name="stock"
          min="0"
          step="1"
          defaultValue={drop?.stock}
          required
        />
      </label>
      <button className="rounded border p-3 font-semibold disabled:opacity-50" disabled={pending}>
        {pending ? "Saving…" : drop ? "Save changes" : "Add drop"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}

export default function Drops({ drops }) {
  // Only the browser knows the time zone, so nothing with a time is drawn on the server.
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!inBrowser) return <p>Loading…</p>;

  return (
    <>
      <p className="mb-6">
        Times are in your time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>

      <h2 className="mb-2 text-xl font-semibold">Add a drop</h2>
      <DropForm />

      {drops.length === 0 && <p>There are no drops yet.</p>}
      {drops.map((drop) => (
        <section key={drop.id} className="mt-6 border-t pt-6">
          <h2 className="mb-2 text-xl font-semibold">{drop.name}</h2>
          <p>Opens {when(drop.opens_at)}</p>
          <p className="mb-4">
            Stock {drop.stock}, reserved {drop.reserved}, left {drop.stock - drop.reserved}
          </p>
          <DropForm drop={drop} />

          <h3 className="mb-2 font-semibold">Who reserved</h3>
          {!drop.people ? (
            <p role="alert">We couldn&apos;t load the reservations. Please try again.</p>
          ) : drop.people.length === 0 ? (
            <p>Nobody yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {drop.people.map((person) => (
                <li key={person.email} className="break-all">
                  {person.email}, {when(person.reserved_at)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <Link className="mt-6 inline-block underline" href="/account">
        My account
      </Link>
    </>
  );
}
