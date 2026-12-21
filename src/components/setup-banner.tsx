import Link from "next/link";
import type { Shop } from "@/lib/types";

/** What the shop still has to fill in before estimates and invoices come out right. */
export function missingSetup(shop: Pick<Shop, "laborRateCents" | "taxRateBps" | "phone" | "address">) {
  const todo: string[] = [];
  if (shop.laborRateCents <= 0) todo.push("labor rate");
  if (shop.taxRateBps <= 0) todo.push("sales tax rate");
  if (!shop.phone.trim()) todo.push("shop phone");
  if (!shop.address.trim()) todo.push("shop address");
  return todo;
}

export function SetupBanner({ todo, owner, zeroLabor }: { todo: string[]; owner: boolean; zeroLabor: boolean }) {
  if (todo.length === 0) return null;
  return (
    <section aria-label="Finish setting up" className="mb-6 rounded-lg border border-warn bg-warn-soft px-4 py-3 text-sm">
      <p className="font-semibold">Finish setting up your shop</p>
      <p className="mt-1">
        Still missing: {todo.join(", ")}.{" "}
        {zeroLabor && <strong>Your labor rate is $0.00, so labor lines will price at zero. </strong>}
        Estimates and invoices print these, and the labor and tax rates set every total.
      </p>
      <p className="mt-2">
        {owner ? <Link href="/settings" className="btn btn-secondary">Open settings</Link> : "Ask the shop owner to fill these in under Settings."}
      </p>
    </section>
  );
}
