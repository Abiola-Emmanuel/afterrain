import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Drops from "./drops";

async function Admin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?next=/admin");

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError) {
    console.error("Admin check error:", adminError.code, adminError.message);
    return <p role="alert">We couldn&apos;t check your access. Please try again.</p>;
  }
  if (!isAdmin) notFound();

  const { data: drops, error } = await supabase
    .from("drops")
    .select("id, name, opens_at, stock, reserved")
    .order("opens_at", { ascending: false });
  if (error) {
    console.error("Drops error:", error.code, error.message);
    return <p role="alert">We couldn&apos;t load the drops. Please try again.</p>;
  }

  // shortcut: one call per drop, and Supabase returns at most 1000 rows each; page the list past that.
  const withPeople = await Promise.all(
    drops.map(async (drop) => {
      const result = await supabase.rpc("admin_reservations", { p_drop_id: drop.id });
      if (result.error) {
        console.error("Admin reservations error:", result.error.code, result.error.message);
      }
      return { ...drop, people: result.data };
    }),
  );

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Drops</h1>
      <Drops drops={withPeople} />
    </>
  );
}

// The heading is inside, so people who aren't admins never see it.
export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <Suspense fallback={<p>Loading…</p>}>
        <Admin />
      </Suspense>
    </main>
  );
}
