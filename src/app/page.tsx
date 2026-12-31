import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, CarFront, ClipboardList, Columns3, FileText, MessageSquareText, Package, ShieldCheck, Smartphone, Users, Wrench, BarChart3 } from "lucide-react";
import { Reveal, Spotlight } from "@/components/motion/reveal";
import { Badge, Logo, Plate } from "@/components/ui";
import { RotatingWord, ShopFeed } from "./landing-motion";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://baywise.app";

export const metadata: Metadata = {
  title: { absolute: "Auto Repair Shop Software: Repair Orders, Estimates & Invoices | Baywise" },
  description:
    "Baywise is auto repair shop management software for independent shops. Write repair orders, send estimates customers approve from their phone, run the job board, book appointments, track parts and send invoices.",
  keywords: [
    "auto repair shop software",
    "auto repair shop management software",
    "repair order software",
    "auto repair estimate software",
    "auto repair invoice software",
    "mechanic shop software",
    "garage management software",
    "car repair shop software",
    "shop management software",
    "auto shop scheduling software",
    "auto parts inventory software",
    "vehicle service history",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    title: "Baywise: auto repair shop software",
    description: "Repair orders, customer approval links, the job board, appointments, parts and invoices for independent auto repair shops.",
    url: "/",
    siteName: "Baywise",
  },
  twitter: { card: "summary_large_image", title: "Baywise: auto repair shop software", description: "Repair orders, approvals, the job board, appointments, parts and invoices in one place." },
};

const faqs: [string, string][] = [
  ["What is Baywise?", "Baywise is shop management software for independent auto repair shops. It keeps customers, vehicles and their service history, repair orders, estimates and approvals, the job board, appointments, parts inventory, invoices and payments in one place, on a laptop at the front desk and on phones in the bays."],
  ["Can customers approve an estimate from their phone?", "Yes. Baywise makes a private link; you send it from your own phone or email (Baywise does not send texts or emails itself). The customer sees what you found and the price of each job, and approves or declines each one. They never see your cost or margin, and the link expires and can be turned off."],
  ["Does Baywise take card payments?", "No. Payments are recorded by hand: cash, check, a card run on your own terminal, bank transfer or other. You can record part payments, and a paid invoice is marked as paid."],
  ["Can my technicians use it?", "Yes. Technicians sign in with a staff ID, see the jobs assigned to them, move cars between in progress, waiting on parts and ready, and log their work and the parts they used. They never see costs, prices or reports."],
  ["What happens when more work is found after an invoice is sent?", "A sent invoice is never changed. New approved work goes out as a supplement, and the order shows the original invoice, the additional work and the new total."],
  ["Does it work on a phone or tablet?", "Yes. Every screen is built for a phone as well as a laptop, with large buttons for the shop floor."],
  ["Is my shop's data kept separate?", "Yes. Each shop's records are walled off from every other shop's in the database itself, and each person only sees what their role allows."],
];

const keywords = ["Repair orders", "Digital estimates", "Customer approval links", "Auto repair invoicing", "Job board", "Appointment scheduling", "Parts inventory", "Technician work log", "Vehicle service history", "Shop reports", "Staff roles", "Live updates"];

const features: { icon: typeof Wrench; title: string; body: string; id: string }[] = [
  { id: "repair-orders", icon: ClipboardList, title: "Repair order software", body: "Open a repair order in seconds from the customer and their car. Jobs, labor, parts and fees, with cost and price copied onto every line so old orders never change." },
  { id: "estimates", icon: MessageSquareText, title: "Estimates customers approve from their phone", body: "Make one link and text or email it from your own phone. The customer approves or declines each job from theirs, and you see it on the board the moment they answer." },
  { id: "invoicing", icon: FileText, title: "Auto repair invoicing", body: "Turn approved work into an invoice with tax worked out for parts and labor. Print or save a PDF, open it in your own email or messages app to send, and record cash, check or card payments." },
  { id: "job-board", icon: Columns3, title: "A job board for the whole floor", body: "Every car by stage: estimate, waiting on approval, in progress, waiting on parts, ready. Drag a card to move it. Late cars are flagged in red." },
  { id: "scheduling", icon: CalendarDays, title: "Appointment scheduling", body: "A week planner with time slots, quick durations and a warning when a technician is double booked, with the next free time suggested." },
  { id: "inventory", icon: Package, title: "Parts inventory", body: "Cost, price, margin, location and reorder level for every part. Parts used on a job come off the shelf, and every stock change keeps its reason." },
  { id: "vehicle-history", icon: CarFront, title: "Vehicle service history", body: "Each car has its own file with a photo of its model year: every visit, repair, maintenance job, part and invoice, and every owner it has had." },
  { id: "technicians", icon: Wrench, title: "Built for technicians too", body: "Technicians see their own jobs, log what they did and the parts they used, and move cars along. No prices on their screen." },
  { id: "reports", icon: BarChart3, title: "Shop reports", body: "Sales, gross profit and margin, what was invoiced each day, money still owed, sales by labor and parts, and billed hours by technician." },
  { id: "roles", icon: Users, title: "Roles for every person", body: "Owner, service writer and technician each see what their job needs. Give a trusted technician front desk tools with one switch." },
  { id: "phone", icon: Smartphone, title: "Phone, tablet and laptop", body: "The front desk works on a laptop, the bays on a phone. Changes show up on every screen live." },
  { id: "security", icon: ShieldCheck, title: "Your shop's data stays yours", body: "Each shop's records are walled off in the database, and a sent invoice can never be rewritten." },
];

// Each step with the part of the real screen that shows it: which capture, and where to look in it.
const steps: [string, string, string, string][] = [
  ["Check the car in", "Find the customer or add them, pick their car or add it by year, make and model, and write down what they told you.", "today", "50% 22%"],
  ["Estimate and approval", "Add jobs with labor and parts. Text the estimate link from your phone; the customer approves each job from theirs.", "approval", "phone"],
  ["Work the job", "The car moves across the board from approved to in progress to ready. Technicians log their work and parts.", "board", "50% 28%"],
  ["Invoice and get paid", "Send the invoice, record the payment, and the car's history keeps every line for next time.", "invoice", "50% 40%"],
];

/** A piece of the product floating over a photo, the way it looks in the app. */
function Float({ className = "", delay = "0s", children }: { className?: string; delay?: string; children: React.ReactNode }) {
  return (
    <div className={`float-card absolute rounded-2xl border border-line bg-surface/95 p-3.5 text-ink shadow-[var(--shadow-float)] backdrop-blur ${className}`} style={{ animationDelay: delay }}>
      {children}
    </div>
  );
}

/** A real capture of the app in a laptop-like frame. */
function Screen({ name, alt, className = "" }: { name: string; alt: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[1.5rem] border border-line bg-surface p-2 shadow-[var(--shadow-float)] ${className}`}>
      <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-2.5" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" />
      </div>
      <Image src={`/shots/${name}.png`} alt={alt} width={2560} height={1600} sizes="(min-width: 1024px) 60vw, 100vw" className="h-auto w-full rounded-[1rem]" />
    </div>
  );
}

export default function Home() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Baywise",
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Auto repair shop management software",
      operatingSystem: "Web, iOS, Android",
      url: site,
      description: "Shop management software for independent auto repair shops: repair orders, estimates customers approve from a link on their phone, job board, appointments, parts inventory, invoices and payments.",
      featureList: features.map((f) => f.title),
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="sticky top-0 z-30 px-4 pt-4 lg:px-6">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 rounded-full border border-line bg-surface/90 pr-2.5 pl-6 shadow-[var(--shadow-card)] backdrop-blur-md">
          <Link href="/" aria-label="Baywise home"><Logo /></Link>
          <nav aria-label="Sections" className="hidden items-center gap-1 text-sm font-semibold text-ink-2 md:flex">
            <a href="#how-it-works" className="rounded-full px-4 py-2 hover:bg-sunken hover:text-ink">How it works</a>
            <a href="#features" className="rounded-full px-4 py-2 hover:bg-sunken hover:text-ink">Features</a>
            <a href="#team" className="rounded-full px-4 py-2 hover:bg-sunken hover:text-ink">For your team</a>
            <a href="#faq" className="rounded-full px-4 py-2 hover:bg-sunken hover:text-ink">Questions</a>
          </nav>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Link href="/sign-in" className="btn btn-quiet">Sign in</Link>
            <Link href="/sign-up" className="btn btn-primary"><span className="sm:hidden">Start</span><span className="hidden sm:inline">Create your shop</span></Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: what it is, in the words shops search for, beside a mechanic at work with the app floating around them. */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16 lg:px-10 lg:pt-20">
          <div className="rise-in">
            <h1 className="font-sans text-sm font-semibold text-muted">Auto repair shop management software</h1>
            <p className="mt-4 font-display text-[3.75rem] leading-[0.86] font-extrabold sm:text-[5.5rem] lg:text-[6.75rem]">
              <span className="sr-only">Run the shop. Not the paperwork.</span>
              <span aria-hidden="true">Run the shop. Not the </span><RotatingWord words={["paperwork.", "phone tag.", "whiteboard.", "sticky notes."]} />
            </p>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2 lg:text-xl">
              Baywise is <strong className="font-semibold text-ink">auto repair shop software</strong> for independent shops. Write repair orders, send estimates your customers approve from their phone, keep every car moving on the job board, and invoice the work, all in one place.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/sign-up" className="btn btn-primary min-h-13 px-7 text-base">Create your shop</Link>
              <a href="#how-it-works" className="btn btn-secondary min-h-13 px-7 text-base">See how it works</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
              {["Repair orders and estimates", "Approval from the customer’s phone", "Invoices and payments", "Works on phones"].map((t) => (
                <li key={t} className="flex items-center gap-2"><span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />{t}</li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] shadow-[var(--shadow-float)]">
              <Image src="/landing/mechanic.jpg" alt="A mechanic working on an engine in a repair shop" fill priority sizes="(min-width: 1024px) 45vw, 90vw" className="object-cover object-[50%_30%]" />
              <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_120%,rgb(28_27_25/0.55),transparent_60%)]" />
            </div>
            {/* The app around the mechanic: an order waiting on the customer, the customer's answer, and the bill. */}
            <Float className="-top-5 left-2 w-64 sm:-left-10" delay="0s">
              <p className="flex items-center justify-between gap-2 text-xs"><span className="ro">#1042</span><Badge tone="accent">Needs approval</Badge></p>
              <p className="mt-1.5 font-display text-xl leading-tight font-extrabold">2019 Toyota Camry</p>
              <p className="mt-1 flex items-center gap-2 text-xs text-muted"><Plate>7KLM284</Plate>Front brakes, fluid flush</p>
            </Float>
            <div className="absolute -bottom-8 left-3 w-[19rem] sm:-left-12 sm:w-80">
              <ShopFeed />
            </div>
            <Float className="top-[40%] -right-3 hidden w-48 sm:block sm:-right-10" delay="1.6s">
              <p className="text-xs text-muted">Bay 2</p>
              <p className="mt-1 font-semibold">In progress</p>
              <p className="mt-1 text-xs text-muted">Marcus, promised 4:00 PM</p>
            </Float>
          </div>
        </section>

        {/* The words shops look for, moving slowly along. */}
        <section aria-label="What Baywise does" className="mt-16 overflow-hidden border-y border-line bg-surface/60 py-5">
          <ul className="marquee flex w-max gap-10 text-lg font-semibold whitespace-nowrap text-ink-2">
            {[...keywords, ...keywords].map((k, i) => (
              <li key={i} className="flex items-center gap-10" aria-hidden={i >= keywords.length ? "true" : undefined}>
                {k}<span aria-hidden="true" className="size-2 rotate-45 bg-brand" />
              </li>
            ))}
          </ul>
        </section>

        {/* How a car moves through the shop: a real sequence, so the steps are numbered. */}
        <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-28 px-4 pt-24 lg:px-10 lg:pt-32">
          <h2 className="max-w-4xl text-[3rem] leading-[0.9] lg:text-[5rem]">From the keys on the counter to the car back on the road.</h2>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">Every repair order in Baywise follows the way your shop already works, with one screen for each step and nothing to re-type.</p>
          <ol className="mt-12 grid gap-5 md:grid-cols-2">
            {steps.map(([title, body, shot, focus], i) => (
              <li key={title} className="contents"><Reveal delay={i * 90} className="panel overflow-hidden">
                <div className="p-6 lg:p-8">
                  <p className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-chrome font-display text-xl font-extrabold text-surface">{i + 1}</span><span className="font-display text-[1.75rem] leading-none font-extrabold">{title}</span></p>
                  <p className="mt-3 text-ink-2">{body}</p>
                </div>
                <div className="relative h-60 overflow-hidden border-t border-line bg-sunken lg:h-72">
                  {focus === "phone" ? (
                    <Image src={`/shots/${shot}.png`} alt={`${title} in Baywise, on the customer's phone`} width={780} height={1520} sizes="16rem" className="absolute top-6 left-1/2 w-56 -translate-x-1/2 rounded-[1.75rem] border-[6px] border-chrome shadow-[var(--shadow-float)]" />
                  ) : (
                    <div className="absolute inset-4 overflow-hidden rounded-xl border border-line shadow-[var(--shadow-card)]">
                      <Image src={`/shots/${shot}.png`} alt={`${title} in Baywise`} fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" style={{ objectPosition: focus, transform: "scale(1.12)", transformOrigin: focus }} />
                    </div>
                  )}
                </div>
              </Reveal></li>
            ))}
          </ol>
        </section>

        {/* The front desk: a service advisor with the customer, the estimate and its answers around them. */}
        <section id="team" className="mx-auto max-w-7xl scroll-mt-28 px-4 pt-24 lg:px-10 lg:pt-32">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="relative order-2 lg:order-1">
              <div className="relative aspect-[16/11] overflow-hidden rounded-[2.5rem] shadow-[var(--shadow-float)]">
                <Image src="/landing/service-advisor.jpg" alt="A service advisor going over a car with a customer" fill sizes="(min-width: 1024px) 45vw, 90vw" className="object-cover" />
              </div>
              <Float className="-top-6 right-4 w-60" delay="0.6s">
                <p className="text-xs text-muted">Estimate link texted</p>
                <p className="mt-1 font-semibold">Hi Aaliyah, here is your estimate</p>
                <p className="mt-2 text-xs text-ink-2">2 jobs, $716.81 with tax</p>
              </Float>
              <Float className="bottom-8 -left-3 w-52 sm:-left-8" delay="1.8s">
                <p className="text-xs text-muted">Waiting on parts</p>
                <p className="mt-1 font-semibold">Parts arrived</p>
                <p className="mt-2"><Badge tone="ours">In progress</Badge></p>
              </Float>
              <Float className="-right-2 -bottom-6 w-44 sm:-right-6" delay="3s">
                <p className="text-xs text-muted">Ready for pickup</p>
                <p className="mt-1 font-display text-2xl font-extrabold">3 cars</p>
              </Float>
            </div>
            <div className="order-1 lg:order-2">
              <p className="text-sm font-semibold text-muted">For the front desk</p>
              <h2 className="mt-3 text-[3rem] leading-[0.9] lg:text-[4.5rem]">Answer the phone with the answer.</h2>
              <p className="mt-5 text-lg text-ink-2">When a customer calls, their car, its history and where it stands are one search away. You text the estimate link from your phone, approvals come back on their own, and the board shows what is waiting on whom.</p>
              <ul className="mt-6 space-y-3 text-ink-2">
                {["Search by name, phone, plate, VIN or order number", "Customer approval page with no cost or margin shown", "Supplements for work found after the invoice", "Tap to call or text the customer from the order"].map((t) => (
                  <li key={t} className="flex gap-3"><span aria-hidden="true" className="mt-2 size-2 shrink-0 rotate-45 bg-brand" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* The bays: a technician, with what they see on their phone. */}
        <section className="mx-auto max-w-7xl px-4 pt-24 lg:px-10 lg:pt-32">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-muted">For the bays</p>
              <h2 className="mt-3 text-[3rem] leading-[0.9] lg:text-[4.5rem]">Technicians see the job, not the prices.</h2>
              <p className="mt-5 text-lg text-ink-2">Each technician signs in (with a staff ID if they have no email), sees the cars assigned to them, moves them along the board, and logs what they did and the parts they took off the shelf. The desk bills it.</p>
              <ul className="mt-6 space-y-3 text-ink-2">
                {["Large buttons for the shop floor", "Parts used come off the inventory count", "A warning before logging parts on work the customer has not approved", "No cost, price or report on their screen"].map((t) => (
                  <li key={t} className="flex gap-3"><span aria-hidden="true" className="mt-2 size-2 shrink-0 rotate-45 bg-brand" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="relative aspect-[16/11] overflow-hidden rounded-[2.5rem] shadow-[var(--shadow-float)]">
                <Image src="/landing/technician.jpg" alt="A technician inspecting an engine under the hood" fill sizes="(min-width: 1024px) 45vw, 90vw" className="object-cover" />
              </div>
              <Float className="-top-6 -left-3 w-60 sm:-left-8" delay="0.9s">
                <p className="text-xs text-muted">Work log, Marcus Reed</p>
                <p className="mt-1 font-semibold">Used 1 x Brake pads, front set</p>
                <p className="mt-2 text-xs text-ink-2">4 left on the shelf</p>
              </Float>
              <Float className="-right-2 bottom-6 w-52 sm:-right-8" delay="2.1s">
                <p className="text-xs text-muted">2021 Ford F-150</p>
                <p className="mt-1 font-semibold">Mark ready</p>
                <p className="mt-2"><Badge tone="ok">Ready for pickup</Badge></p>
              </Float>
            </div>
          </div>
        </section>

        {/* The whole floor: the job board over a photo of a busy shop. */}
        <section className="mt-24 lg:mt-32">
          <div className="relative overflow-hidden">
            <Image src="/landing/shop-floor.jpg" alt="Cars on lifts in a busy repair shop" fill sizes="100vw" className="object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-chrome/80" />
            <div className="relative mx-auto max-w-7xl px-4 py-20 text-surface lg:px-10 lg:py-28">
              <h2 className="max-w-3xl text-[3rem] leading-[0.9] lg:text-[5rem]">See the whole floor at once.</h2>
              <p className="mt-5 max-w-2xl text-lg text-surface/80">The job board shows every car by stage, with its photo, who has it and when it is promised. Drag a card to move it, and everyone else sees it move.</p>
              <Reveal><Screen name="board" alt="The Baywise job board with a column for each stage and a photo on each car" className="mt-12" /></Reveal>
            </div>
          </div>
        </section>

        {/* Everything it does, with the names shops search for as headings. */}
        <section id="features" className="mx-auto max-w-7xl scroll-mt-28 px-4 pt-24 lg:px-10 lg:pt-32">
          <h2 className="max-w-4xl text-[3rem] leading-[0.9] lg:text-[5rem]">Everything a repair shop runs on, in one place.</h2>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">Baywise replaces the whiteboard, the paper repair orders, the spreadsheet of parts and the separate invoicing tool.</p>
          <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ id, icon: Icon, title, body }, i) => (
              <Reveal key={id} delay={(i % 3) * 80}><Spotlight className="h-full rounded-3xl">
              <article id={id} className="scroll-mt-28 border-t border-line-strong px-1 pt-6 pb-4">
                <span className="grid size-11 place-items-center rounded-2xl bg-surface text-ink shadow-[var(--shadow-card)] ring-1 ring-line"><Icon size={20} aria-hidden="true" /></span>
                <h3 className="mt-4 text-[1.625rem] leading-tight">{title}</h3>
                <p className="mt-2 text-ink-2">{body}</p>
              </article>
              </Spotlight></Reveal>
            ))}
          </div>
        </section>

        {/* The customer's side: what they see on their phone. */}
        <section className="mx-auto mt-24 max-w-7xl px-4 lg:mt-32 lg:px-10">
          <div className="grid items-center gap-10 overflow-hidden rounded-[2.5rem] bg-chrome p-8 text-surface lg:grid-cols-[1fr_22rem] lg:gap-20 lg:p-16">
            <div>
              <p className="text-sm font-semibold text-surface/60">For your customers</p>
              <h2 className="mt-3 text-[3rem] leading-[0.88] lg:text-[5.5rem]">They approve the work from their phone.</h2>
              <p className="mt-6 max-w-xl text-lg text-surface/75">Send a private link. They see a photo of their car, what you found and the price of each job, then approve or pass on each one. Never your cost, your margin or anyone else&rsquo;s records. The link expires, and you can turn it off.</p>
            </div>
            <Image src="/shots/approval.png" alt="The customer approval page on a phone, with Approve and Not now for each job" width={780} height={1520} sizes="22rem" className="mx-auto h-auto w-full max-w-xs rounded-[2rem] border-8 border-surface/15" />
          </div>
        </section>

        {/* Plain answers to the questions shops ask, also given to search engines as an FAQ. */}
        <section id="faq" className="mx-auto max-w-4xl scroll-mt-28 px-4 pt-24 lg:px-10 lg:pt-32">
          <h2 className="text-[3rem] leading-[0.9] lg:text-[4.5rem]">Questions shops ask.</h2>
          <div className="mt-10 space-y-3">
            {faqs.map(([q, a]) => (
              <details key={q} className="group rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)] open:border-line-strong">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-lg font-semibold">
                  <h3 className="font-sans text-lg font-semibold">{q}</h3>
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="px-6 pb-6 text-ink-2">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto mt-24 max-w-7xl px-4 lg:mt-32 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-8 border-t-2 border-ink pt-10">
            <div>
              <h2 className="max-w-3xl text-[3rem] leading-[0.88] lg:text-[6rem]">Open your first repair order today.</h2>
              <p className="mt-4 max-w-xl text-lg text-ink-2">Create your shop, add a customer and their car, and write the first repair order in a few minutes.</p>
            </div>
            <Link href="/sign-up" className="btn btn-primary min-h-14 px-8 text-lg">Create your shop</Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-24 max-w-7xl px-4 pb-12 lg:px-10">
        <div className="grid gap-10 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-muted">Auto repair shop management software for independent shops in the United States.</p>
          </div>
          <nav aria-label="Features">
            <p className="text-sm font-semibold">Features</p>
            <ul className="mt-3 space-y-2 text-sm text-ink-2">
              {features.slice(0, 6).map((f) => <li key={f.id}><a href={`#${f.id}`} className="hover:text-ink hover:underline">{f.title}</a></li>)}
            </ul>
          </nav>
          <nav aria-label="More">
            <p className="text-sm font-semibold">More</p>
            <ul className="mt-3 space-y-2 text-sm text-ink-2">
              {features.slice(6).map((f) => <li key={f.id}><a href={`#${f.id}`} className="hover:text-ink hover:underline">{f.title}</a></li>)}
            </ul>
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-3 text-xs text-muted">
          <span>Product screens show a sample shop with made-up customers.</span>
          <span>Photos by Sten Rademaker, Vitaly Gariev, Kate Ibragimova and Winston Chen on Unsplash. <Link href="/credits" className="underline underline-offset-2">Photo credits and licenses</Link></span>
        </div>
      </footer>
    </>
  );
}
