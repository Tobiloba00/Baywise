import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import type { Role } from "@/lib/types";
import { InviteForm, PendingInvite, ShopForm, StaffLoginForm, StaffRow } from "./forms";

function Section({ title, blurb, children }: { title: string; blurb: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 py-8 first:pt-0 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="text-[1.75rem] leading-none">{title}</h2>
        <p className="mt-1.5 text-sm text-muted">{blurb}</p>
      </div>
      {children}
    </section>
  );
}

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user, shop } = await requireMember(["owner"]);
  const [staff, invites] = await Promise.all([
    supabase.from("memberships").select("user_id, name, email, role, login, desk_access").order("created_at"),
    supabase.from("invites").select("id, email, role, expires_at").is("accepted_at", null).order("created_at"),
  ]);
  if (staff.error || invites.error) throw new Error("Could not load settings.");

  return (
    <>
      <PageHeader title="Settings" meta="Only owners can see and change these." />
      {/* Each setting group: what it is for on the left, the controls on the right. */}
      <div className="max-w-5xl divide-y divide-line-strong">
        <Section title="Shop" blurb="Printed on estimates and invoices. The labor rate and tax rate set the totals on every new line item.">
          <Panel>
            <ShopForm shop={shop} />
          </Panel>
        </Section>
        <Section title="Staff" blurb="Owners manage staff and settings. Service writers see prices and invoices. Technicians see only their own jobs, with no costs, unless you give a trusted technician front desk tools.">
          <Panel>
            <ul className="divide-y divide-line">
              {staff.data.map((s) => (
                <StaffRow key={s.user_id} userId={s.user_id} name={s.name} email={s.email} role={s.role as Role} isMe={s.user_id === user.id} login={s.login} deskAccess={s.desk_access} />
              ))}
            </ul>
            <InviteForm />
            <StaffLoginForm />
          </Panel>
        </Section>
        {invites.data.length > 0 && (
          <Section title="Pending invites" blurb="Links that have been created but not used yet.">
            <Panel>
              <ul className="divide-y divide-line">
                {invites.data.map((i) => <PendingInvite key={i.id} id={i.id} email={i.email} role={i.role as Role} expires={shortDate(i.expires_at)} />)}
              </ul>
            </Panel>
          </Section>
        )}
      </div>
    </>
  );
}
