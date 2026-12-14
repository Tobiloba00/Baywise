import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { Field, PageHeader, Panel } from "@/components/ui";
import { roleName, shop, staff } from "@/lib/data";
import { SaveForm } from "./save-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" meta="Only owners can change these." />
      <div className="max-w-3xl space-y-6">
        <Panel title="Shop">
          <SaveForm>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Shop name"><input className="input" name="name" defaultValue={shop.name} required /></Field>
              <Field label="Phone"><input className="input" type="tel" name="phone" defaultValue={shop.phone} required /></Field>
              <Field label="Street"><input className="input" name="address" defaultValue={shop.address} /></Field>
              <Field label="City, state, ZIP"><input className="input" name="city" defaultValue={shop.city} /></Field>
              <Field label="Labor rate per hour"><input className="input" name="rate" inputMode="decimal" defaultValue={(shop.laborRateCents / 100).toFixed(2)} /></Field>
              <Field label="Time zone">
                <select className="input" name="tz" defaultValue={shop.timezone}>
                  {["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"].map((z) => <option key={z}>{z}</option>)}
                </select>
              </Field>
              <Field label="Sales tax rate (%)"><input className="input" name="tax" inputMode="decimal" defaultValue={shop.taxRateBps / 100} /></Field>
              <fieldset className="text-sm">
                <legend className="mb-1 font-medium">Apply sales tax to</legend>
                <label className="mr-6 inline-flex min-h-11 items-center gap-2"><input type="checkbox" defaultChecked={shop.taxParts} className="size-5 accent-accent" />Parts</label>
                <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" defaultChecked={shop.taxLabor} className="size-5 accent-accent" />Labor</label>
              </fieldset>
            </div>
          </SaveForm>
        </Panel>
        <Panel
          title="Staff"
          action={
            <FormDialog
              trigger="Invite"
              title="Invite a team member"
              submit="Send invite"
              fields={[{ name: "name", label: "Name" }, { name: "email", label: "Email", type: "email" }, { name: "role", label: "Role", options: Object.values(roleName) }]}
            />
          }
        >
          <ul className="divide-y divide-line">
            {staff.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0"><span className="block font-medium">{s.name}</span><span className="block truncate text-sm text-muted">{s.email}</span></span>
                <span className="text-sm">{roleName[s.role]}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-line bg-paper px-4 py-3 text-sm text-muted">Technicians see jobs and vehicles, not cost, prices or reports.</p>
        </Panel>
      </div>
    </>
  );
}
