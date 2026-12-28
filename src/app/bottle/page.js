import Controls from "./controls";

export const metadata = {
  title: "The bottle | Afterrain",
  description: "Test page for the 3D bottle.",
  robots: { index: false, follow: false },
};

export default function BottlePage() {
  return (
    <main>
      <h1 className="sr-only">Afterrain</h1>
      <Controls />
    </main>
  );
}
