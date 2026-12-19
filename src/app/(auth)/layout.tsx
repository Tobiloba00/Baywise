import Link from "next/link";
import { Badge, LiftArt, Logo, Plate } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex flex-col px-6 py-8 lg:px-14">
        <Link href="/" className="self-start"><Logo markClass="text-brand" /></Link>
        <div className="m-auto w-full max-w-sm py-10">{children}</div>
      </main>
      <aside className="hidden flex-col justify-between gap-10 bg-chrome p-14 text-white lg:flex">
        <p className="max-w-lg font-display text-5xl leading-[1.02] font-bold tracking-[-0.035em]">Every car in the shop, where it stands, and what it is waiting on.</p>
        {/* A ticket as it looks on the board. */}
        <div className="max-w-md rotate-[-1.5deg] rounded-xl bg-surface p-5 text-ink shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl leading-tight font-bold tracking-tight">2019 Honda Civic</p>
              <p className="mt-1.5 flex items-center gap-2 text-sm text-muted"><span className="ro">#1042</span><Plate>7KLM284</Plate></p>
            </div>
            <Badge tone="accent">Needs approval</Badge>
          </div>
          <p className="mt-4 border-t border-line pt-3 text-sm text-ink-2">Waiting for the customer to answer.</p>
        </div>
        <LiftArt className="h-24 w-auto self-start text-white/80" />
      </aside>
    </div>
  );
}
