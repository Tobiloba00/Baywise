import type { Metadata } from "next";
import Link from "next/link";
import { Bays } from "@/components/bays";
import { missingSetup, SetupBanner } from "@/components/setup-banner";
import { GettingStarted } from "@/components/getting-started";
import { SampleShopButton } from "@/components/sample-shop-button";
import { Badge, EmptyState, PageHeader, Panel, Plate, StageBadge } from "@/components/ui";
import { boardStages, clock, dayName, due, stageName } from "@/lib/format";
import { isLate, promisedList } from "@/lib/schedule";
import { carName, listCustomers, listOrders, listParts, listVisits, shopContext, type Order } from "@/lib/records";
import { NewOrder } from "../new-order";
import { TodayCustomize } from "./customize";
import { todayPanels } from "./panels";

export const metadata: Metadata = { title: "Today" };

export default async function Dashboard() {
  const { desk, role, now, today, name, prefs, shop } = await shopContext();
  const hour = Number(now.slice(11, 13));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const [orders, visits, parts] = await Promise.all([
    listOrders({ open: true }),
    desk ? listVisits(today, tomorrow) : [],
    desk ? listParts() : [],
  ]);
  const lowParts = parts.filter((p) => p.onHand <= p.reorderAt);
  const open = orders.sort((a, b) => a.promised.localeCompare(b.promised));
  const late = (o: Order) => isLate(o, now);
  const promised = promisedList(open, now);
  // A car on the promised list is not listed a second time here.
  const onPromised = new Set(promised.map((o) => o.id));
  const attention = open.filter((o) => ["approval", "parts", "ready", "estimate"].includes(o.stage) && !onPromised.has(o.id));
  const who = (o: Order) => o.customer?.name ?? o.concern;

  const lateCount = open.filter(late).length;
  const inBays = open.filter((o) => o.bay).length;
  const cards = [
    { label: "Open orders", value: open.length, href: "/orders", tone: "neutral", word: "Open", note: `${inBays} in a bay` },
    { label: "Awaiting approval", value: open.filter((o) => o.stage === "approval").length, href: "/board", tone: "accent", word: "Waiting", note: "The customer has the link" },
    { label: "Ready for pickup", value: open.filter((o) => o.stage === "ready").length, href: "/board", tone: "ok", word: "Ready", note: "Call the customer" },
    { label: "Late", value: lateCount, href: "/board", tone: lateCount > 0 ? "bad" : "neutral", word: lateCount > 0 ? "Late" : "On time", note: lateCount > 0 ? "Past the promised time" : "Nothing is past its time" },
  ] as const;
  const byStage = boardStages.map((stage) => ({ stage, count: open.filter((o) => o.stage === stage).length }));
  const most = Math.max(1, ...byStage.map((r) => r.count));
  const barTone: Record<string, string> = { estimate: "bg-ours", approval: "bg-accent", approved: "bg-ours", in_progress: "bg-ours", parts: "bg-accent", ready: "bg-ok" };

  // A brand-new shop has nothing to show yet, so show what to do instead.
  const firstRun = desk && open.length === 0 ? await listCustomers() : null;
  const starting = firstRun && firstRun.length === 0;

  const panels = todayPanels(desk, prefs);

  const nodes: Record<string, React.ReactNode> = {
    kpis: open.length > 0 && (
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.label}>
            <Link href={card.href} className="panel block h-full p-5 transition-colors hover:bg-sunken">
              <span className="flex min-h-10 items-start justify-between gap-2">
                <span className="text-sm font-medium text-muted">{card.label}</span>
                <Badge tone={card.tone}>{card.word}</Badge>
              </span>
              <span className="mt-4 block font-display text-[4.5rem] leading-[0.85] font-extrabold tabular-nums">{card.value}</span>
              <span className="mt-3 block text-sm text-muted">{card.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    ),
    // A technician only sees their own cars, so a floor plan would call full bays free.
    bays: desk && open.length > 0 && (
      <section aria-label="In the bays">
        <Bays
          bays={[1, 2, 3, 4].map((bay) => {
            const order = open.find((o) => o.bay === bay);
            return { bay, car: order && { vehicle: carName(order.vehicle), who: order.tech?.name ?? null, href: `/orders/${order.id}` } };
          })}
        />
      </section>
    ),
    attention: open.length > 0 && (
      <Panel title="Needs your attention">
        {attention.length === 0 ? (
          <EmptyState title="Nothing else is stuck">Every other open car is approved or being worked on.</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {attention.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 px-5 py-3.5 hover:bg-sunken">
                  <span className="min-w-0">
                    <span className="block font-display text-2xl leading-none font-extrabold">{carName(o.vehicle)}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      <span className="ro">#{o.number}</span>
                      <Plate>{o.vehicle.plate}</Plate>
                      <span>{who(o)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <StageBadge stage={o.stage} />
                    <span className="mt-1.5 block text-xs text-muted">Due {due(o.promised, today).replace(/^T/, "t")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    ),
    stages: open.length > 0 && (
      <Panel title="Cars by stage">
        <ul className="space-y-3 px-5 py-4">
          {byStage.map(({ stage, count }) => (
            <li key={stage} className="grid grid-cols-[8.5rem_1fr_1.5rem] items-center gap-3 text-sm">
              <span className="font-medium">{stageName[stage]}</span>
              <span className="h-3 rounded-sm bg-sunken ring-1 ring-line ring-inset"><span className={`block h-3 rounded-sm ${barTone[stage]}`} style={{ width: `${(count / most) * 100}%` }} /></span>
              <span className="text-right font-semibold tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      </Panel>
    ),
    promised: open.length > 0 && (
      <Panel title="Promised today" action={<Link href="/board" className="link text-sm">Job board</Link>}>
        {promised.length === 0 ? (
          <EmptyState title="No cars are promised today" />
        ) : (
          <ul className="divide-y divide-line">
            {promised.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="flex gap-4 px-5 py-3.5 text-sm hover:bg-sunken">
                  <span className={`w-24 shrink-0 font-display text-2xl whitespace-nowrap leading-none font-extrabold tabular-nums ${late(o) ? "text-bad" : ""}`}>
                    {o.promised.startsWith(today) ? clock(o.promised.slice(11)) : due(o.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")}
                    {late(o) && <span className="block font-sans text-xs font-bold">Late</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{carName(o.vehicle)}</span>
                    <span className="block text-muted">{who(o)}. {o.tech?.name ?? "No technician"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    ),
    appointments: desk && (
      <Panel title="Appointments today" action={<Link href="/appointments" className="link text-sm">Schedule</Link>}>
        {visits.length === 0 ? (
          <EmptyState title="Nothing booked today" />
        ) : (
          <ul className="divide-y divide-line">
            {visits.map((v) => (
              <li key={v.id} className="flex gap-4 px-5 py-3.5 text-sm">
                <span className="w-24 shrink-0 font-display text-2xl leading-none font-extrabold whitespace-nowrap tabular-nums">{clock(v.startsAt.slice(11))}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{v.customer}</span>
                  <span className="block text-muted">{carName(v.car)}. {v.reason}</span>
                  {!v.confirmed && <span className="mt-1 block"><Badge tone="warn">Unconfirmed</Badge></span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    ),
    lowstock: desk && (
      <Panel title="Running low" action={<Link href="/inventory" className="link text-sm">Inventory</Link>}>
        {lowParts.length === 0 ? (
          <EmptyState title="Every part is stocked" />
        ) : (
          <ul className="divide-y divide-line">
            {lowParts.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 truncate font-medium">{p.name}</span>
                {p.onHand === 0 ? <Badge tone="bad">Out of stock</Badge> : <Badge tone="warn">{p.onHand} left</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    ),
  };

  // Full-width blocks stand alone; the rest flow into two columns, in the order this person chose.
  const shown = panels.visible.filter((p) => nodes[p.key]);
  const blocks: ({ wide: true; key: string } | { wide: false; keys: string[] })[] = [];
  for (const p of shown) {
    const last = blocks[blocks.length - 1];
    if (p.wide) blocks.push({ wide: true, key: p.key });
    else if (last && !last.wide) last.keys.push(p.key);
    else blocks.push({ wide: false, keys: [p.key] });
  }

  return (
    <>
      <PageHeader title={`${greeting}, ${name.split(" ")[0]}`} meta={`${dayName(today)}. ${open.length} ${open.length === 1 ? "car" : "cars"} open.`}>
        {desk && !starting && <NewOrder today={today} />}
        <TodayCustomize all={panels.all} hidden={panels.hiddenKeys} />
      </PageHeader>

      {desk && <SetupBanner todo={missingSetup(shop)} owner={role === "owner"} zeroLabor={shop.laborRateCents <= 0} />}

      {firstRun && (
        <GettingStarted
          steps={[
            { title: "Add a customer", hint: "Name and a phone number to reach them.", href: "/customers", done: firstRun.length > 0 },
            { title: "Add their vehicle", hint: "Year, make, model and plate. Ownership history starts here.", href: "/customers", done: firstRun.some((c) => c.cars.length > 0) },
            { title: "Open a repair order", hint: "What they reported and when you promised it back.", href: "/orders", done: false },
          ]}
          extra={role === "owner" && firstRun.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted">Just looking around?</p>
              <SampleShopButton />
            </div>
          ) : undefined}
        />
      )}

      {open.length === 0 && !starting && (
        <div className="panel mb-6">
          <EmptyState art title={desk ? "No open repair orders" : "Nothing is assigned to you"} action={desk && <NewOrder today={today} />}>
            {desk ? "Open a repair order and the day fills in from there." : "Jobs show here when the front desk gives you one."}
          </EmptyState>
        </div>
      )}

      <div className="space-y-6">
        {blocks.map((b) =>
          b.wide ? (
            <div key={b.key}>{nodes[b.key]}</div>
          ) : (
            <div key={b.keys.join()} className="gap-6 lg:columns-2">
              {b.keys.map((k) => <div key={k} className="mb-6 break-inside-avoid">{nodes[k]}</div>)}
            </div>
          ),
        )}
      </div>
    </>
  );
}
