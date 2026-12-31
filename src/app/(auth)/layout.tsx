import Link from "next/link";
import { CarPhoto } from "@/components/car-photo";
import { Badge, Logo, Plate } from "@/components/ui";

/** Sign in, sign up and password screens: the form on a floating sheet, and the shop floor beside it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh p-3 sm:p-6">
      <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-[88rem] overflow-hidden rounded-[2.25rem] border border-line bg-surface/80 shadow-[var(--shadow-float)] backdrop-blur-md sm:min-h-[calc(100dvh-3rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <main className="flex flex-col px-6 py-8 sm:px-10 lg:px-14">
          <Link href="/" className="self-start"><Logo /></Link>
          <div className="m-auto w-full max-w-sm py-10">{children}</div>
          <p className="text-xs text-muted">Repair orders, approvals, invoices and the schedule for independent shops. <Link href="/credits" className="underline underline-offset-2">Photo credits</Link></p>
        </main>

        <aside className="relative m-3 hidden overflow-hidden rounded-[1.75rem] bg-chrome p-12 text-surface lg:flex lg:flex-col">
          <div aria-hidden="true" className="absolute -top-32 -right-24 size-[34rem] rounded-full bg-brand/25 blur-3xl" />
          <div aria-hidden="true" className="absolute -bottom-40 -left-20 size-[28rem] rounded-full bg-accent/20 blur-3xl" />
          <p className="relative max-w-xl font-display text-[4.25rem] leading-[0.92] font-extrabold">Every car in the shop, where it stands, and what it is waiting on.</p>

          <div className="relative mt-auto">
            <CarPhoto car={{ make: "Toyota", model: "Camry", year: 2019 }} priority credit className="aspect-[16/9] w-full shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)]" rounded="rounded-[1.5rem]" />
            {/* A ticket and an invoice as they look in the app, floating over the car. */}
            <div className="absolute -top-10 right-6 w-72 rotate-[2deg] rounded-2xl bg-surface p-4 text-ink shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7)]">
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-2xl leading-none font-extrabold">2019 Toyota Camry</p>
                <Badge tone="accent">Needs approval</Badge>
              </div>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted"><span className="ro">#1042</span><Plate>7KLM284</Plate></p>
              <p className="mt-3 border-t border-line pt-2.5 text-sm text-ink-2">Waiting for the customer to answer.</p>
            </div>
            <div className="absolute -bottom-6 left-6 flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-ink shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7)]">
              <span className="grid size-10 place-items-center rounded-full bg-ok-soft font-display text-lg font-extrabold text-ok-strong">$</span>
              <span>
                <span className="block text-xs text-muted">Invoice #2001</span>
                <span className="block font-semibold">Paid by check</span>
              </span>
              <Badge tone="ok">Paid</Badge>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
