import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

async function Account() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?next=/account");

  return (
    <>
      <p className="mb-6 break-all">Logged in as {data.claims.email}</p>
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
