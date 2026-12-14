import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Skeleton } from "@/components/ui";
import { requireMember } from "@/lib/session";

async function Member({ children }: { children: React.ReactNode }) {
  const me = await requireMember();
  return (
    <Shell shopName={me.shop.name} user={me.name} role={me.role}>
      <p className="no-print mb-4 rounded-md bg-sunken px-3 py-2 text-sm text-ink-2">
        The customers, orders and figures on these screens are samples and are not saved.
      </p>
      {children}
    </Shell>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-6"><div className="panel"><Skeleton rows={8} /></div></div>}>
      <Member>{children}</Member>
    </Suspense>
  );
}
