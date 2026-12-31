import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import type { Role } from "@/lib/types";
import { InviteForm, PendingInvite, ShopForm, StaffLoginForm, StaffRow, TemplateForm, ChecklistForm, BookingSettingsForm, IntervalsForm, ExplainerForm } from "./forms";
import { explainerConfigured } from "@/lib/explain";
import { headers } from "next/headers";
import { getBookingSettings, getTemplates, listInspectionTemplates } from "@/lib/records";
import { messageBlanks, messageDefaults, messageKinds, messageName } from "@/lib/messages";

function Section({ id, title, blurb, children }: { id: string; title: string; blurb: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-[2rem] leading-none">{title}</h2>
      <p className="mt-2 mb-4 max-w-2xl text-sm text-muted">{blurb}</p>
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
  const [templates, checklists, booking, list, intervals, ai] = await Promise.all([getTemplates(), listInspectionTemplates(), getBookingSettings(), headers(), supabase.from("service_intervals").select("name, match, months, miles").order("position"), supabase.from("ai_settings").select("explainer").maybeSingle()]);
  if (intervals.error) throw new Error("Could not load settings.");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${list.get("x-forwarded-proto") ?? "http"}://${list.get("host") ?? "localhost:3000"}`;

  return (
    <>
      <PageHeader title="Settings" meta="Only owners can see and change these." />
      {/* A short contents list on the left; the settings themselves on the right. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-28 space-y-1 text-sm">
            {[["#shop", "Shop details"], ["#messages", "Messages"], ["#inspections", "Inspections"], ["#booking", "Online booking"], ["#intervals", "Service intervals"], ["#explainer", "Plain-English help"], ["#staff", "Staff"], ["#add", "Add someone"], ...(invites.data.length ? [["#invites", "Pending invites"]] : [])].map(([href, label]) => (
              <li key={href}><a href={href} className="flex min-h-10 items-center rounded-xl px-3 font-medium text-ink-2 hover:bg-surface hover:text-ink">{label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="max-w-4xl space-y-12">
        <Section id="shop" title="Shop details" blurb="Printed on estimates and invoices. The labor rate and tax rate set the totals on every new line item.">
          <Panel>
            <ShopForm shop={shop} />
          </Panel>
        </Section>
        <Section id="messages" title="Messages" blurb="The words that fill in when the desk taps Text customer. Baywise does not send them: your messages app opens with the words in, and you press send.">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_15rem]">
            <Panel>
              <div className="divide-y divide-line">
                {messageKinds.map((k) => <TemplateForm key={k} kind={k} name={messageName[k]} body={templates[k]} standard={messageDefaults[k]} />)}
              </div>
            </Panel>
            <div className="text-sm xl:sticky xl:top-28 xl:self-start">
              <p className="mb-2 font-medium">Blanks you can use</p>
              <dl className="space-y-1.5">
                {messageBlanks.map(([blank, means]) => <div key={blank}><dt className="font-mono text-[13px]">{blank}</dt><dd className="text-muted">{means}</dd></div>)}
              </dl>
            </div>
          </div>
        </Section>
        <Section id="inspections" title="Inspections" blurb="The checklists a technician works through on a repair order. Changes apply to inspections started after you save.">
          <Panel>
            <div className="divide-y divide-line">
              {checklists.map((c) => <ChecklistForm key={c.id} id={c.id} name={c.name} sections={c.sections} />)}
              <details className="group">
                <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">Add another checklist</summary>
                <ChecklistForm />
              </details>
            </div>
          </Panel>
        </Section>
        {booking && (
          <Section id="booking" title="Online booking" blurb="A page where customers ask for a time, with no account. Each one arrives as a request at the top of Appointments; nothing is booked until you confirm it.">
            <Panel><BookingSettingsForm settings={booking} origin={origin} /></Panel>
          </Section>
        )}
        <Section id="intervals" title="Service intervals" blurb="How often each service comes due. Due soon lists cars whose last matching job here was that long ago.">
          <Panel><IntervalsForm intervals={intervals.data} /></Panel>
        </Section>
        <Section id="explainer" title="Plain-English help" blurb="Help customers understand an estimate without a phone call.">
          <Panel><ExplainerForm on={ai.data?.explainer ?? true} configured={explainerConfigured()} /></Panel>
        </Section>
        <Section id="staff" title="Staff" blurb="Technicians see only their own jobs and no prices. Turn on front desk tools for one you trust. Role changes save as you pick them.">
          <Panel>
            <ul className="divide-y divide-line">
              {staff.data.map((s) => (
                <StaffRow key={s.user_id} userId={s.user_id} name={s.name} email={s.email} role={s.role as Role} isMe={s.user_id === user.id} login={s.login} deskAccess={s.desk_access} />
              ))}
            </ul>
          </Panel>
        </Section>
        <Section id="add" title="Add someone" blurb="Send an invite link, or make a login on the spot for someone without email.">
          <div className="grid gap-6 md:grid-cols-2">
            <Panel><InviteForm /></Panel>
            <Panel><StaffLoginForm /></Panel>
          </div>
        </Section>
        {invites.data.length > 0 && (
          <Section id="invites" title="Pending invites" blurb="Links that have been created but not used yet.">
            <Panel>
              <ul className="divide-y divide-line">
                {invites.data.map((i) => <PendingInvite key={i.id} id={i.id} email={i.email} role={i.role as Role} expires={shortDate(i.expires_at)} />)}
              </ul>
            </Panel>
          </Section>
        )}
        </div>
      </div>
    </>
  );
}
