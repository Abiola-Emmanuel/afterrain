import Link from "next/link";
import Drop from "./drop";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-semibold">Afterrain</h1>
      <Drop />
      <Link className="mt-6 inline-block underline" href="/account">
        My account
      </Link>
    </main>
  );
}
