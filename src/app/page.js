import { Outfit } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ScrollStory from "./scroll-story";

const outfit = Outfit({ subsets: ["latin"] });

async function AccountLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? <Link href="/account">Account</Link> : <Link href="/login?next=/">Log in</Link>;
}

function Header() {
  return (
    <header className="absolute inset-x-0 top-0 flex h-16 items-center justify-between px-(--pad) text-lg [&_a]:-mx-3 [&_a]:p-3">
      <p>Afterrain</p>
      <Suspense>
        <AccountLink />
      </Suspense>
    </header>
  );
}

export default function Home() {
  return (
    <div className={`${outfit.className} flex-1 bg-[#1d0e19] text-[#f6eff8]`}>
      <main>
        <ScrollStory header={<Header />} />
      </main>
      <footer className="px-[clamp(1.25rem,3vw,4.5rem)] py-10">
        <p>Afterrain. A practice project, nothing here is for sale.</p>
      </footer>
    </div>
  );
}
