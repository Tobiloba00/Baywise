import Link from "next/link";
import { Badge } from "@/components/ui";
import s from "./bays.module.css";

export type Bay = { bay: number; car?: { vehicle: string; who: string | null; href?: string } };

/** A car seen from above, parked in its bay. */
const TopCar = () => (
  <svg viewBox="0 0 40 72" aria-hidden="true" className={s.topCar}>
    <path d="M8 6Q20 0 32 6l3 14v42q0 6-6 8H11q-6-2-6-8V20z" />
    <path className={s.glass} d="M10 22q10-5 20 0l-2 10H12zM12 50h16l2 9q-10 4-20 0z" />
    <path d="M1 25h4v7H1zM35 25h4v7h-4z" />
  </svg>
);

/** The shop's bays as a floor plan with painted lines. */
export function Bays({ bays }: { bays: Bay[] }) {
  return (
    <ol className={s.bays} aria-label="Bays">
      {bays.map(({ bay, car }) => {
        const body = car ? (
          <>
            <TopCar />
            <b>{car.vehicle.replace(/^\d{4} /, "")}</b>
            <span>{car.who?.split(" ")[0] ?? "No tech"}</span>
          </>
        ) : (
          <b>Free</b>
        );
        return (
          <li key={bay} className={car ? s.bay : `${s.bay} ${s.free}`}>
            <span className={s.bayNo}>{bay}</span>
            {car?.href ? <Link href={car.href} className={s.bayCar}>{body}</Link> : <span className={s.bayCar}>{body}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export type MapBay = { bay: number; car?: { id: string; vehicle: string; plate: string; who: string | null; stage: string; tone: "ours" | "accent" | "ok" | "bad"; when: string; late: boolean } };

/** The floor plan for the job board: each bay is a stall with its car seen from above, who has it, what stage, and when it is promised. */
export function BayMap({ bays, outside }: { bays: MapBay[]; outside: number }) {
  return (
    <section aria-label="Bay map" className={s.map}>
      <ol className={s.stalls}>
        {bays.map(({ bay, car }) => (
          <li key={bay} className={car ? s.stall : `${s.stall} ${s.empty}`}>
            <span className={s.stallNo}><span className="sr-only">Bay </span>{bay}</span>
            {car ? (
              <Link href={`/orders/${car.id}`} className={s.stallCar}>
                <TopCar />
                <b className={s.stallName}>{car.vehicle}</b>
                <span className={s.stallMeta}>{car.plate && <span className="plate">{car.plate}</span>}<span>{car.who ?? "No technician"}</span></span>
                <span className={s.stallFoot}>
                  <Badge tone={car.late ? "bad" : car.tone}>{car.late ? "Late" : car.stage}</Badge>
                  <span className={car.late ? s.lateTime : undefined}>{car.when}</span>
                </span>
              </Link>
            ) : (
              <span className={s.stallCar}><b className={s.free2}>Free</b><span className={s.stallMeta}>Nothing on this lift</span></span>
            )}
          </li>
        ))}
      </ol>
      <p className={s.outside}>{outside === 0 ? "Every open car is in a bay or done." : `${outside} open ${outside === 1 ? "car is" : "cars are"} not in a bay.`}</p>
    </section>
  );
}
