import { ImageResponse } from "next/og";

export const alt = "Baywise: auto repair shop management software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card shown when the site is shared: the name, what it is, and the shop's yellow. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#1c1b19", color: "#f4f1ea", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 44, fontWeight: 800 }}>
          <div style={{ width: 18, height: 56, background: "#f2b705", borderRadius: 4 }} />
          Baywise
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02 }}>Auto repair shop software</div>
          <div style={{ fontSize: 34, color: "rgba(244,241,234,0.75)" }}>Repair orders, estimates approved from the customer’s phone, the job board, appointments, parts and invoices.</div>
        </div>
      </div>
    ),
    size,
  );
}
