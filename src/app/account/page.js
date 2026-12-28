import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

async function Account() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?next=/account");

  // Filtered by user, because admins can see everyone's reservations.
  const { data: reservations, error } = await supabase
    .from("reservations")
    .select("id, created_at, drops(name)")
    .eq("user_id", data.claims.sub)
    .order("created_at", { ascending: false });
  if (error) console.error("Reservations error:", error.code, error.message);

  // Only decides whether to show the link; /admin does its own check.
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError) console.error("Admin check error:", adminError.code, adminError.message);

  return (
    <>
      <p className="mb-6 break-all">Logged in as {data.claims.email}</p>
      {isAdmin && (
        <Link className="mb-6 inline-block underline" href="/admin">
          Admin
        </Link>
      )}
      <h2 className="mb-2 text-xl font-semibold">My reservations</h2>
      {error ? (
        <p className="mb-6" role="alert">
          We couldn&apos;t load your reservations. Please try again.
        </p>
      ) : reservations.length === 0 ? (
        <p className="mb-6">
          No reservations yet.{" "}
          <Link className="underline" href="/">
            See the current drop
          </Link>
        </p>
      ) : (
        <ul className="mb-6 flex flex-col gap-2">
          {reservations.map((reservation) => (
            <li key={reservation.id}>
              {reservation.drops.name}, reserved on{" "}
              {new Date(reservation.created_at).toLocaleDateString("en-GB", {
                dateStyle: "long",
                timeZone: "UTC",
              })}
            </li>
          ))}
        </ul>
      )}
      <form action={logOut}>
        <button className="w-full rounded border p-3">Log out</button>
      </form>
    </>
  );
}

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-semibold">Your account</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}
