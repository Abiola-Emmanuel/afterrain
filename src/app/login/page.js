import { redirect } from "next/navigation";
import { Suspense } from "react";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import LoginForm from "./form";

async function Login({ searchParams }) {
  const next = safeNext((await searchParams).next);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(next);

  return <LoginForm next={next} />;
}

export default function LoginPage({ searchParams }) {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-semibold">Log in or sign up</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Login searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
