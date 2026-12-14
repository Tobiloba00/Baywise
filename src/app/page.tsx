import Link from "next/link";
import { Logo } from "@/components/ui";

/** A real capture of the app, with a phone-sized version on small screens. */
function Shot({ name, alt, eager }: { name: string; alt: string; eager?: boolean }) {
  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={`/shots/${name}.png`} width={name === "board" ? 2880 : 2560} height={name === "board" ? 1280 : 1600} />
      <img src={`/shots/${name}-phone.png`} alt={alt} width={780} height={1520} loading={eager ? "eager" : "lazy"} className="h-auto w-full rounded-lg border border-line-strong shadow-[0_24px_48px_-28px_rgb(28_26_23/0.35)]" />
    </picture>
  );
}

const steps = [
  {
    title: "Write the estimate",
    body: "Group labor, parts and fees into jobs. You see cost beside price on every line, and the total updates as you go.",
    shot: "order",
    alt: "A repair order with jobs, line items, cost, price and approval status",
  },
  {
    title: "See every car at once",
    body: "The job board shows what is being estimated, what is waiting on the customer or on parts, and what is ready for pickup.",
    shot: "board",
    alt: "The job board with a timeline of cars promised today and repair orders grouped by who they are waiting on",
  },
  {
    title: "Invoice and record the payment",
    body: "Record cash, checks, bank transfers or a card run on your own terminal. Baywise does not process cards. A sent invoice is never rewritten.",
    shot: "invoice",
    alt: "An invoice showing line items, tax, a deposit and the balance due",
  },
];

const roles = [
  ["Jobs, vehicles and service history", true, true, true],
  ["Cost, price and invoices", true, true, false],
  ["Reports", true, false, false],
  ["Staff and shop settings", true, false, false],
] as const;

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 lg:px-8">
        <Logo />
        <nav aria-label="Account" className="flex gap-2">
          <Link href="/sign-in" className="btn btn-quiet">Sign in</Link>
          <Link href="/sign-up" className="btn btn-secondary hidden sm:inline-flex">Create your shop</Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-10 lg:px-8 lg:pt-20">
          <div className="grid gap-6 lg:grid-cols-[3fr_2fr] lg:items-end">
            <h1 className="text-[2.6rem] leading-[1.05] font-semibold tracking-tight sm:text-6xl">Know where every car stands.</h1>
            <div>
              <p className="text-lg text-ink-2">Repair orders, customer approvals, invoices and the day&rsquo;s schedule for independent auto repair shops.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/sign-up" className="btn btn-primary min-h-12 px-5">Create your shop</Link>
                <Link href="/sign-in" className="btn btn-secondary min-h-12 px-5">Sign in</Link>
              </div>
            </div>
          </div>
          <div className="mx-auto mt-12 max-w-sm sm:max-w-none">
            <Shot name="today" eager alt="The Today screen: open repair orders, the four bays, items needing attention and the schedule" />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-24 lg:px-8">
          <div className="grid items-center gap-10 border-y border-ink py-12 lg:grid-cols-[1fr_20rem] lg:gap-20">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your customer answers from their phone.</h2>
              <p className="mt-4 max-w-xl text-lg text-ink-2">Send a private link. They read what you found, then approve or pass on each job. They see your prices for that one visit, never your cost or anyone else&rsquo;s records.</p>
              <Link href="/a/sample-9Qk2vXr7LmTd4HcNpA8sWfE1uYbJ6gZo" className="btn btn-secondary mt-6">Open the sample customer page</Link>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/shots/approval.png" alt="The customer's approval page with a price and Approve button for each job" width={780} height={1520} loading="lazy" className="mx-auto h-auto w-full max-w-xs rounded-[1.75rem] border-8 border-ink" />
          </div>
        </section>

        {steps.map((step, i) => (
          <section key={step.shot} className="mx-auto max-w-6xl px-4 pt-20 lg:px-8">
            <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-10">
              <div className={`border-t-2 border-accent pt-4 lg:col-span-3 ${i % 2 ? "lg:order-2" : ""}`}>
                <h2 className="text-2xl font-semibold">{step.title}</h2>
                <p className="mt-2 text-ink-2">{step.body}</p>
              </div>
              <div className="mx-auto w-full max-w-sm sm:max-w-none lg:col-span-9">
                <Shot name={step.shot} alt={step.alt} />
              </div>
            </div>
          </section>
        ))}

        <section className="mx-auto max-w-3xl px-4 pt-24 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-tight">Each person sees what their job needs.</h2>
          <div className="panel mt-6 overflow-hidden">
            <table className="data-table [&_td]:px-3 [&_th]:px-3">
              <thead>
                <tr><th><span className="sr-only">Access</span></th><th>Owner</th><th>Service writer</th><th>Technician</th></tr>
              </thead>
              <tbody>
                {roles.map(([label, ...access]) => (
                  <tr key={label}>
                    <th scope="row" className="!border-line !text-sm !font-normal !text-ink">{label}</th>
                    {access.map((yes, i) => <td key={i} className={yes ? "font-medium" : "text-muted"}>{yes ? "Yes" : "No"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-24 bg-ink text-paper">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-14 lg:px-8">
            <h2 className="max-w-md text-3xl font-semibold tracking-tight">Set up your shop and write the first repair order.</h2>
            <Link href="/sign-up" className="btn btn-primary min-h-12 px-6">Create your shop</Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-muted lg:px-8">
        <span>Baywise</span>
        <span>Screens show a sample shop with made-up customers.</span>
      </footer>
    </>
  );
}
