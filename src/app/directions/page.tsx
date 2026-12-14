import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Job board directions", robots: { index: false, follow: false } };

const directions = [
  { href: "/directions/floor", name: "Painted floor", idea: "Shop safety signs and bay lines. Jobs are grouped by who is holding them." },
  { href: "/directions/rack", name: "Key rack", idea: "Every car is a key tag on a hook. The colour of the tag says who has it." },
  { href: "/directions/times", name: "Promise sheet", idea: "A timetable. Cars are listed by when you said they would be done." },
];

export default function Page() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Job board directions</h1>
      <p className="mt-1 text-sm text-muted">Three working pages with the same sample jobs. Nothing is saved.</p>
      <ul className="mt-6 space-y-3">
        {directions.map((d) => (
          <li key={d.href}>
            <Link href={d.href} className="panel block p-4 hover:bg-sunken">
              <span className="block font-semibold">{d.name}</span>
              <span className="block text-sm text-ink-2">{d.idea}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
