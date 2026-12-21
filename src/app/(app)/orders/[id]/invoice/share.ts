import { money } from "@/lib/money";

/** The words that go with an invoice when it is emailed or texted. */
export function messageFor(p: { shopName: string; name: string; car: string; label: string; number: number; totalCents: number; dueCents: number }) {
  const hello = p.name ? `Hi ${p.name.split(" ")[0]},` : "Hello,";
  const owing = p.dueCents > 0 ? `The balance due is ${money(p.dueCents)}.` : "It is paid in full. Thank you.";
  return `${hello}\n\n${p.label} #${p.number} for your ${p.car} is attached. The total is ${money(p.totalCents)}. ${owing}\n\nThank you,\n${p.shopName}`;
}
