import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Skeleton } from "@/components/ui";
import { requireMember } from "@/lib/session";

async function Member({ children }: { children: React.ReactNode }) {
  const me = await requireMember();
  return (
    <Shell shopName={me.shop.name} user={me.name} role={me.role}>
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
