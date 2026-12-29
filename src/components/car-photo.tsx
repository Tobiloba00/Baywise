"use client";

import { useState } from "react";

type Car = { make: string; model: string; year?: number | string | null };

export const carPhotoUrl = ({ make, model, year }: Car, angle?: string) =>
  `/api/car-image?${new URLSearchParams({ make, model, ...(year ? { year: String(year) } : {}), ...(angle ? { angle } : {}) })}`;

/**
 * A real photo of the car, found from its make and model. A quiet drawing sits underneath, so the frame is never
 * empty while the photo loads, and stays if no photo is found.
 */
export function CarPhoto({ car, className = "", rounded = "rounded-2xl", priority = false, fit = "cover" }: { car: Car; className?: string; rounded?: string; priority?: boolean; fit?: "cover" | "contain" }) {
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
          src={carPhotoUrl(car) + (tries ? "&retry=1" : "")}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => (tries === 0 ? window.setTimeout(() => setTries(1), 1200) : setTries(2))}
          className={`absolute inset-0 size-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
        />
      )}
      {missing && <span className="sr-only">{alt}</span>}
    </span>
  );
}
