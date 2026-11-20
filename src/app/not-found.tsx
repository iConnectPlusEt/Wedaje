import Link from "next/link";

export const metadata = { title: "Page not found | Wedaj" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-10 text-center">
      <p className="text-5xl" aria-hidden>☕</p>
      <h1 className="mt-4 text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 muted">The link may be old, or the profile is no longer listed.</p>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/companions" className="btn btn-primary">Find a companion</Link>
        <Link href="/" className="btn btn-ghost">Go to the home page</Link>
      </div>
    </div>
  );
}
