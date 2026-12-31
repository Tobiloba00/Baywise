"use client";

import { useEffect, useState } from "react";

type Car = { make: string; model: string; year?: number | string | null; /** With photo_path, the shop's own photo of this car is shown instead. */ id?: string; photo_path?: string | null };

/** The shop's own photo, served through our route so only its members can open it. */
const ownPhotoUrl = (car: Car) => (car.id && car.photo_path ? `/api/vehicle-photo/${car.id}?v=${encodeURIComponent(car.photo_path.split("/").pop() ?? "")}` : null);

export const carPhotoUrl = ({ make, model, year }: Pick<Car, "make" | "model" | "year">, angle?: string) =>
  `/api/car-image?${new URLSearchParams({ make, model, ...(year ? { year: String(year) } : {}), ...(angle ? { angle } : {}) })}`;

/**
 * A real photo of the car, found from its make and model. A quiet drawing sits underneath, so the frame is never
 * empty while the photo loads, and stays if no photo is found.
 */
type Credit = { author: string; license: string; licenseUrl: string; page: string; source: string };

/** Who took the photo and its license, asked once per car model (the answer is cached for a week). */
function useCredit(car: Car, on: boolean) {
  const [credit, setCredit] = useState<Credit | null>(null);
  const url = carPhotoUrl(car) + "&credit=1";
  useEffect(() => {
    if (!on) return;
    let live = true;
    fetch(url).then((r) => (r.ok ? r.json() : null)).then((c) => { if (live && c) setCredit(c); }).catch(() => {});
    return () => { live = false; };
  }, [url, on]);
  return credit;
}

/** The photo's credit as a line of text with links to its source and license. Place it outside any link. */
export function PhotoCredit({ car, note, className = "text-muted" }: { car: Car; note?: string; className?: string }) {
  const credit = useCredit(car, true);
  return (
    <p className={`text-xs ${className}`}>
      {note && <>{note} </>}
      {credit ? (
        <>Photo: <a href={credit.page} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{credit.author}</a>{credit.licenseUrl ? <>, <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer license" className="underline underline-offset-2">{credit.license}</a></> : <>, {credit.license}</>}, via {credit.source}. <a href="/credits" className="underline underline-offset-2">Credits</a></>
      ) : (
        <>Photo via Wikimedia Commons. <a href="/credits" className="underline underline-offset-2">Credits</a></>
      )}
    </p>
  );
}

export function CarPhoto({ car, className = "", rounded = "rounded-2xl", priority = false, fit = "cover", credit: showCredit = false }: { car: Car; className?: string; rounded?: string; priority?: boolean; fit?: "cover" | "contain"; /** The photographer's name on the photo itself (plain text, safe inside a link). */ credit?: boolean }) {
  const own = ownPhotoUrl(car);
  const credit = useCredit(car, showCredit && !own);
  // One quiet retry: the photo service sometimes refuses a burst of requests.
  const [tries, setTries] = useState(0);
  const missing = tries > 1;
  const alt = `${car.year ?? ""} ${car.make} ${car.model}`.trim();
  return (
    <span className={`relative block overflow-hidden bg-sunken ${rounded} ${className}`}>
      <svg viewBox="0 0 240 124" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="absolute inset-0 m-auto h-1/2 w-3/5 text-line-strong">
        <path d="M58 84V72q0-6 8-8l18-4 14-16q4-4 10-4h28q6 0 10 4l12 16 18 4q8 2 8 8v12" />
        <path d="M58 84h18M100 84h44M168 84h14" />
        <circle cx="88" cy="86" r="12" />
        <circle cx="156" cy="86" r="12" />
        <path d="M20 112h200" />
      </svg>
      {!missing && (
        // A plain img: the photo comes through our own route, which answers with a redirect to the image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={tries}
          src={own ?? carPhotoUrl(car) + (tries ? "&retry=1" : "")}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => (tries === 0 ? window.setTimeout(() => setTries(1), 1200) : setTries(2))}
          className={`absolute inset-0 size-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
        />
      )}
      {missing && <span className="absolute inset-x-0 bottom-0 truncate px-2 pb-1.5 text-center text-[11px] leading-4 text-muted"><span className="sr-only">{alt}. </span>Photo may differ from your car</span>}
      {showCredit && !own && !missing && credit && <span className="absolute right-1.5 bottom-1.5 max-w-[85%] truncate rounded-full bg-chrome/70 px-2 py-0.5 text-[10px] leading-4 text-surface" title={`Photo: ${credit.author}, ${credit.license}, via ${credit.source}`}>© {credit.author}, {credit.license}</span>}
    </span>
  );
}
