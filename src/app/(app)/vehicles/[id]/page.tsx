import type { Metadata } from "next";
import { CountUp } from "@/components/motion/count-up";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, ClipboardList, Gauge, Receipt } from "lucide-react";
import { CarPhoto, PhotoCredit } from "@/components/car-photo";
import { FormDialog } from "@/components/form-dialog";
import { Plate, StageBadge } from "@/components/ui";
import { due, longDate } from "@/lib/format";
import { lineTotal, money } from "@/lib/money";
import { carName, getVehicle, getVehicleFile, listCustomers, listOrders, shopContext } from "@/lib/records";
import { transferVehicle, updateVehicle } from "../../actions";
import { vehicleFields } from "../fields";
import { VehicleFile } from "./file";
import { OwnPhoto } from "./own-photo";

export const metadata: Metadata = { title: "Vehicle" };

// Work that keeps a car healthy rather than fixing a fault. A plain guess from the job's name.
const maintenance = /oil|filter|rotat|flush|fluid|inspect|tune|align|wiper|coolant|service|maintenance|balance|recharge|battery test|tire pressure|belt|hose|plugs service/i;

function Stat({ icon: Icon, label, value, note }: { icon: typeof Gauge; label: string; value: string; note?: string }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <span className="flex items-center gap-2.5 text-sm text-muted"><span className="grid size-9 place-items-center rounded-full bg-sunken text-ink ring-1 ring-line ring-inset"><Icon size={17} aria-hidden="true" /></span>{label}</span>
      <span className="mt-3 block font-display text-[2.25rem] leading-none font-extrabold tabular-nums"><CountUp value={value} /></span>
      {note && <span className="mt-1.5 block text-xs text-muted">{note}</span>}
    </div>
  );
}

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { desk, today, shop } = await shopContext();
  const vehicle = await getVehicle((await params).id);
  if (!vehicle) notFound();
  const [history, customers] = await Promise.all([listOrders({ vehicleId: vehicle.id }), desk ? listCustomers() : []]);
  const file = await getVehicleFile(history.map((o) => o.id));
  const owner = vehicle.owners.find((o) => !o.to)?.customer;
  const others = customers.filter((c) => c.id !== owner?.id).map((c) => ({ value: c.id, label: c.name }));
  const open = history.find((o) => o.stage !== "closed");
  const last = history[0];
  const spent = file.invoices.reduce((sum, i) => sum + i.total, 0);
  const name = `${carName(vehicle)} ${vehicle.trim}`.trim();
  const jobs = file.jobs.map((j) => {
    const lines = j.lines.map((l) => ({ id: l.id, kind: l.kind, description: l.description, qtyHundredths: l.qtyHundredths, amount: lineTotal(l) }));
    return { id: j.id, orderId: j.orderId, title: j.title, note: j.note, approval: j.approval, type: maintenance.test(j.title) ? ("maintenance" as const) : ("repair" as const), lines, total: lines.reduce((s, l) => s + l.amount, 0) };
  });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link href={owner ? `/customers/${owner.id}` : "/board"} className="mb-2 inline-flex min-h-8 items-center text-sm font-medium text-muted hover:text-ink">
            <span aria-hidden="true" className="mr-1.5">&larr;</span>{owner ? owner.name : "Job board"}
          </Link>
          <h1 className="text-[2.75rem] leading-[0.92] lg:text-[4rem]">{name}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-3 text-muted"><Plate>{vehicle.plate}</Plate>{vehicle.vin && <span className="font-mono text-sm">{vehicle.vin}</span>}</p>
        </div>
        {desk && (
          <div className="flex flex-wrap gap-2">
            <FormDialog trigger="Edit car" title="Edit vehicle" action={updateVehicle.bind(null, vehicle.id)} fields={vehicleFields(vehicle)} />
            {others.length > 0 && (
              <FormDialog
                trigger="Transfer owner"
                title="Transfer to a new owner"
                submit="Transfer"
                action={transferVehicle.bind(null, vehicle.id)}
                fields={[
                  { name: "owner", label: "New owner", options: others },
                  { name: "date", label: "Transfer date", type: "date", value: today },
                ]}
              />
            )}
          </div>
        )}
      </div>

      {/* The car in the middle, what we know about it on either side. */}
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 lg:grid-cols-[14rem_minmax(0,1fr)_16rem]">
        <div className="order-2 grid grid-cols-2 gap-3 lg:order-1 lg:grid-cols-1">
          <Stat icon={Gauge} label="Mileage" value={vehicle.mileage.toLocaleString("en-US")} note="miles at the last visit" />
          <Stat icon={ClipboardList} label="Visits" value={String(history.length)} note={last ? `Last on ${longDate(last.openedOn)}` : "None yet"} />
        </div>
        <div className="relative order-1 lg:order-2">
          <div aria-hidden="true" className="absolute inset-x-[8%] -bottom-3 h-10 rounded-[50%] bg-chrome/25 blur-2xl" />
          <CarPhoto car={vehicle} priority className="relative aspect-[16/10] w-full shadow-[var(--shadow-float)]" rounded="rounded-[2rem]" />
          {vehicle.photo_path ? <p className="mt-3 text-center text-xs text-muted">Our own photo of this car.</p> : <PhotoCredit car={vehicle} note="A photo of the model, not this exact car." className="mt-3 text-center text-muted" />}
          {desk && <OwnPhoto shopId={shop.id} vehicleId={vehicle.id} current={vehicle.photo_path ?? null} />}
        </div>
        <div className="order-3 grid grid-cols-2 gap-3 lg:grid-cols-1">
          {open ? (
            <Link href={`/orders/${open.id}`} className="block rounded-3xl border border-chrome bg-surface p-5 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5">
              <span className="flex items-center justify-between gap-2 text-sm text-muted">In the shop now <StageBadge stage={open.stage} /></span>
              <span className="mt-3 block font-semibold">#{open.number}: {open.concern}</span>
              <span className="mt-1.5 block text-xs text-muted">Promised {due(open.promised, today)}</span>
            </Link>
          ) : (
            <Stat icon={CalendarCheck} label="In the shop" value="No" note="No open repair order" />
          )}
          {desk ? <Stat icon={Receipt} label="Billed to date" value={money(spent)} note={`${file.invoices.length} ${file.invoices.length === 1 ? "invoice" : "invoices"}`} /> : <Stat icon={Gauge} label="Trim" value={vehicle.trim || "None"} />}
          {owner && (
            <Link href={`/customers/${owner.id}`} className="col-span-2 block rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5 lg:col-span-1">
              <span className="text-sm text-muted">Owner</span>
              <span className="mt-1 flex items-center gap-3"><span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-chrome text-sm font-semibold text-surface">{owner.name.charAt(0)}</span><span className="font-semibold">{owner.name}</span></span>
              <span className="mt-2 block text-xs text-muted">Since {longDate(vehicle.owners.find((o) => !o.to)!.from)}{vehicle.owners.length > 1 ? `, ${vehicle.owners.length - 1} before` : ""}</span>
            </Link>
          )}
        </div>
      </section>

      <VehicleFile
        visits={history.map((o) => ({ id: o.id, number: o.number, openedOn: o.openedOn, stage: o.stage, concern: o.concern, mileageIn: o.mileageIn }))}
        jobs={jobs}
        invoices={file.invoices}
        owners={desk ? vehicle.owners : []}
        desk={desk}
        logging={{ vehicleId: vehicle.id, mileage: vehicle.mileage, today, open: open ? { id: open.id, number: open.number } : null }}
      />
    </>
  );
}
