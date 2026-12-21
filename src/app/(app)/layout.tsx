import { Suspense } from "react";
import { Live } from "@/components/live";
import { Shell } from "@/components/shell";
import { Skeleton } from "@/components/ui";
import { Tours } from "@/components/tours";
import { requireMember } from "@/lib/session";

async function Member({ children }: { children: React.ReactNode }) {
  const me = await requireMember(undefined, { allowTemporaryPassword: true });
  return (
    <Shell shopName={me.shop.name} user={me.name} role={me.role} baseRole={me.baseRole}>
      <Live shopId={me.shop.id} />
      {!me.mustChange && <Tours role={me.role} seen={me.toursSeen} />}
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
