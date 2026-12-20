import Link from "next/link";
import { Badge, Logo } from "@/components/ui";

/** A real capture of the app, with a phone-sized version on small screens. */
function Shot({ name, alt, eager }: { name: string; alt: string; eager?: boolean }) {
  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={`/shots/${name}.png`} width={name === "board" ? 2880 : 2560} height={name === "board" ? 1520 : 1600} />
      <img src={`/shots/${name}-phone.png`} alt={alt} width={780} height={1520} loading={eager ? "eager" : "lazy"} className="h-auto w-full rounded-2xl border border-line-strong bg-surface shadow-[0_40px_80px_-40px_rgb(17_18_20/0.45)]" />
    </picture>
  );
}

const stages = [
  ["Estimate", "ours", "Writing up what you found."],
  ["Waiting on approval", "accent", "The customer has the link."],
  ["Approved", "ours", "Cleared to start."],
  ["In progress", "ours", "On a lift."],
  ["Waiting on parts", "accent", "Stopped until it arrives."],
  ["Ready for pickup", "ok", "Done. Call the customer."],
  ["Closed", "neutral", "Handed back."],
] as const;

const roles = [
  ["Jobs, vehicles and service history", true, true, true],
  ["Cost, price and invoices", true, true, false],
  ["Reports", true, false, false],
  ["Staff and shop settings", true, false, false],
] as const;

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 lg:px-10">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link href="/sign-in" className="btn btn-quiet">Sign in</Link>
          <Link href="/sign-up" className="btn btn-primary hidden sm:inline-flex">Create your shop</Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-7xl px-4 pt-10 lg:px-10 lg:pt-20">
          <h1 className="max-w-6xl text-[4.25rem] leading-[0.84] sm:text-[7rem] lg:text-[9.5rem]">Know where every car stands.</h1>
          <div className="mt-8 flex flex-wrap items-center gap-x-10 gap-y-6 lg:mt-12">
            <p className="max-w-md text-xl text-ink-2">Repair orders, customer approvals, invoices and the day&rsquo;s schedule for independent auto repair shops.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/sign-up" className="btn btn-primary min-h-12 px-6 text-base">Create your shop</Link>
              <Link href="/sign-in" className="btn btn-secondary min-h-12 px-6 text-base">Sign in</Link>
            </div>
          </div>
          <div className="mx-auto mt-14 max-w-sm sm:max-w-none lg:mt-20">
            <Shot name="today" eager alt="The Today screen: open repair orders, the four bays, items needing attention and the schedule" />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-28 lg:px-10 lg:pt-40">
          <h2 className="max-w-3xl text-[3.25rem] leading-[0.9] lg:text-[6rem]">Every car is in one place at a time.</h2>
          <p className="mt-5 max-w-xl text-lg text-ink-2">Colour means one thing everywhere: orange is waiting, dark is your move, green is ready to hand back, red is stuck or late.</p>
          <ol className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-7">
            {stages.map(([name, tone, line]) => (
              <li key={name} className="flex flex-col gap-3 bg-surface p-5">
                <Badge tone={tone}>{name}</Badge>
                <span className="text-sm text-muted">{line}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-28 lg:px-10 lg:pt-40">
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:items-end lg:gap-14">
            <div>
              <h2 className="text-[3.25rem] leading-[0.9] lg:text-[5rem]">See the whole floor at once.</h2>
              <p className="mt-5 text-lg text-ink-2">The job board groups cars by who you are waiting on. Late jobs are flagged, and the timeline shows what is promised today and when.</p>
            </div>
            <div className="mx-auto w-full max-w-sm sm:max-w-none">
              <Shot name="board" alt="The job board with a timeline of cars promised today and repair orders grouped by who they are waiting on" />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-28 lg:px-10 lg:pt-40">
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end lg:gap-14">
            <div className="mx-auto w-full max-w-sm sm:max-w-none lg:order-1">
              <Shot name="invoice" alt="An invoice showing line items, tax, a deposit and the balance due" />
            </div>
            <div className="lg:order-2">
              <h2 className="text-[3.25rem] leading-[0.9] lg:text-[5rem]">Invoice it. Record the payment.</h2>
              <p className="mt-5 text-lg text-ink-2">Cash, checks, bank transfers or a card run on your own terminal. Baywise does not process cards. A sent invoice is never rewritten: later work goes out as a supplement.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-28 max-w-7xl px-4 lg:mt-40 lg:px-10">
          <div className="grid items-center gap-10 rounded-3xl bg-chrome p-8 text-surface lg:grid-cols-[1fr_20rem] lg:gap-20 lg:p-16">
            <div>
              <h2 className="text-[3.25rem] leading-[0.88] lg:text-[6.5rem]">Your customer answers from their phone.</h2>
              <p className="mt-6 max-w-xl text-lg text-surface/75">Send a private link. They read what you found, then approve or pass on each job. They see your prices for that one visit, never your cost or anyone else&rsquo;s records. The link expires, and you can turn it off.</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/shots/approval.png" alt="The customer's approval page with a price and Approve button for each job" width={780} height={1520} loading="lazy" className="mx-auto h-auto w-full max-w-xs rounded-[1.75rem] border-8 border-surface/15" />
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pt-28 lg:px-10 lg:pt-40">
          <h2 className="text-[3.25rem] leading-[0.9] lg:text-[5rem]">Each person sees what their job needs.</h2>
          <div className="panel mt-8 overflow-hidden">
            <table className="data-table [&_td]:px-4 [&_th]:px-4">
              <thead>
                <tr><th><span className="sr-only">Access</span></th><th>Owner</th><th>Service writer</th><th>Technician</th></tr>
              </thead>
              <tbody>
                {roles.map(([label, ...access]) => (
                  <tr key={label}>
                    <th scope="row" className="!text-sm !font-normal !text-ink">{label}</th>
                    {access.map((yes, i) => <td key={i} className={yes ? "font-semibold" : "text-muted"}>{yes ? "Yes" : "No"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto mt-28 max-w-7xl px-4 lg:mt-40 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-8 border-t-2 border-ink pt-10">
            <h2 className="max-w-3xl text-[3.25rem] leading-[0.88] lg:text-[7rem]">Open your first repair order.</h2>
            <Link href="/sign-up" className="btn btn-primary min-h-14 px-8 text-lg">Create your shop</Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-12 text-sm text-muted lg:px-10">
        <span>Baywise</span>
        <span>Screens show a sample shop with made-up customers.</span>
      </footer>
    </>
  );
}
