import Link from "next/link";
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
