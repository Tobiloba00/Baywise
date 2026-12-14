import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import type { Role } from "@/lib/types";
import { InviteForm, PendingInvite, ShopForm, StaffRow } from "./forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user, shop } = await requireMember(["owner"]);
  const [staff, invites] = await Promise.all([
    supabase.from("memberships").select("user_id, name, email, role").order("created_at"),
    supabase.from("invites").select("id, email, role, expires_at").is("accepted_at", null).order("created_at"),
  ]);
  if (staff.error || invites.error) throw new Error("Could not load settings.");

  return (
    <>
      <PageHeader title="Settings" meta="Only owners can see and change these." />
      <div className="max-w-3xl space-y-6">
        <Panel title="Shop">
          <ShopForm shop={shop} />
        </Panel>
        <Panel title="Staff">
          <ul className="divide-y divide-line">
            {staff.data.map((s) => (
              <StaffRow key={s.user_id} userId={s.user_id} name={s.name} email={s.email} role={s.role as Role} isMe={s.user_id === user.id} />
            ))}
          </ul>
          <InviteForm />
        </Panel>
        {invites.data.length > 0 && (
          <Panel title="Pending invites">
            <ul className="divide-y divide-line">
              {invites.data.map((i) => <PendingInvite key={i.id} id={i.id} email={i.email} role={i.role as Role} expires={shortDate(i.expires_at)} />)}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
