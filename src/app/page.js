import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="mb-6 text-2xl font-semibold">Afterrain</h1>
      <Link className="underline" href="/login">
        Log in or sign up
      </Link>
    </main>
  );
}
