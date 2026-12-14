import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="flex flex-col px-6 py-8">
        <Link href="/" className="self-start"><Logo /></Link>
        <div className="m-auto w-full max-w-sm py-10">{children}</div>
      </main>
      <aside className="hidden flex-col justify-center bg-ink p-12 text-paper lg:flex">
        <p className="max-w-md text-3xl leading-tight font-semibold tracking-tight">Every car in the shop, where it stands, and what it is waiting on.</p>
        <ol className="mt-8 max-w-md divide-y divide-paper/20 border-y border-paper/20 text-sm">
          {["Write the estimate", "Send the customer a link to approve", "Invoice and record payment"].map((step, i) => (
            <li key={step} className="flex gap-4 py-3"><span className="text-paper/60 tabular-nums">{i + 1}</span>{step}</li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
