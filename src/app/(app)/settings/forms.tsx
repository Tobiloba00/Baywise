"use client";

import { useState } from "react";
import { Field } from "@/components/ui";
import { useSubmit } from "@/components/use-submit";
import { roleName } from "@/lib/data";
import { formatPhone } from "@/lib/phone";
import type { Role, Shop } from "@/lib/types";
import { changeRole, createStaff, inviteStaff, removeStaff, resetStaffPassword, revokeInvite, setDeskAccess, updateShop, type Result } from "./actions";

const zones = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"]];
const roleOptions = Object.entries(roleName).map(([value, label]) => <option key={value} value={value}>{label}</option>);

function Notice({ state }: { state: Result }) {
  if (state.error) return <p role="alert" className="text-sm text-bad">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-ok">{state.message}</p>;
  return null;
}

export function ShopForm({ shop }: { shop: Shop }) {
  const [state, onSubmit, pending] = useSubmit<Result>(updateShop, {});
  const [phone, setPhone] = useState(shop.phone);
  const [rate, setRate] = useState((shop.laborRateCents / 100).toFixed(2));
  const zeroRate = Number(rate.replace(/[^\d.]/g, "") || 0) === 0;
  return (
    <form className="p-4" onSubmit={onSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Shop name"><input className="input" name="name" defaultValue={shop.name} maxLength={120} required /></Field>
        <Field label="Phone"><input className="input" type="tel" inputMode="tel" name="phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} maxLength={40} placeholder="(555) 123-4567" /></Field>
        <Field label="Street"><input className="input" name="address" defaultValue={shop.address} maxLength={200} /></Field>
        <Field label="City, state, ZIP"><input className="input" name="city" defaultValue={shop.city} maxLength={200} /></Field>
        <Field label="Labor rate per hour"><input className="input" name="rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} required />{zeroRate && <span role="status" className="mt-1.5 block text-sm font-medium text-accent-strong">Labor rate is $0.00. Labor lines will price at zero until you set it.</span>}</Field>
        <Field label="Time zone">
          <select className="input" name="timezone" defaultValue={shop.timezone}>{zones.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </Field>
        <Field label="Sales tax rate (%)"><input className="input" name="tax" inputMode="decimal" defaultValue={shop.taxRateBps / 100} /></Field>
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">Apply sales tax to</legend>
          <label className="mr-6 inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="taxParts" defaultChecked={shop.taxParts} className="size-5 accent-ink" />Parts</label>
          <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="taxLabor" defaultChecked={shop.taxLabor} className="size-5 accent-ink" />Labor</label>
        </fieldset>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving" : "Save changes"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}

/** Shown once, right after a login is made or reset. The password is not stored anywhere the owner can read it again. */
function Credentials({ login, password, intro }: { login: string; password: string; intro: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Baywise sign in\nStaff ID: ${login}\nTemporary password: ${password}`;
  return (
    <div role="status" className="mt-3 rounded-md border border-line-strong bg-surface p-3 text-sm">
      <p className="mb-2 font-medium">{intro}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted">Staff ID</dt><dd className="font-mono break-all">{login}</dd>
        <dt className="text-muted">Temporary password</dt><dd className="font-mono">{password}</dd>
      </dl>
      <button type="button" className="btn btn-secondary mt-3" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copied" : "Copy both"}</button>
    </div>
  );
}

export function StaffRow({ userId, name, email, role, isMe, login, deskAccess }: { userId: string; name: string; email: string; role: Role; isMe: boolean; login: string | null; deskAccess: boolean }) {
  const [deskState, onDesk, savingDesk] = useSubmit<Result>(setDeskAccess, {});
  const [resetState, onReset, resetting] = useSubmit<Result>(resetStaffPassword, {});
  const [roleState, onRole, savingRole] = useSubmit<Result>(changeRole, {});
  const [removeState, onRemove, removing] = useSubmit<Result>(removeStaff, {});
  const [confirming, setConfirming] = useState(false);
  const autosave = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <li className="px-5 py-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <span className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-chrome font-semibold text-surface">{name.trim().charAt(0).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{name}{isMe && <span className="font-normal text-muted"> (you)</span>}</span>
            <span className="block truncate text-sm text-muted">{login ? <>Staff ID <span className="font-mono text-ink">{login}</span></> : email}</span>
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {/* Changing the role saves it straight away. */}
          <form onSubmit={onRole}>
            <input type="hidden" name="userId" value={userId} />
            <select key={role} name="role" defaultValue={role} disabled={savingRole} onChange={autosave} aria-label={`Role for ${name}`} className="input w-44">{roleOptions}</select>
          </form>
          {login && (
            <form onSubmit={onReset}>
              <input type="hidden" name="userId" value={userId} />
              <button type="submit" disabled={resetting} className="btn btn-quiet">{resetting ? "Resetting" : "Reset password"}</button>
            </form>
          )}
          {!isMe && (confirming ? (
            <form onSubmit={onRemove} className="pair">
              <input type="hidden" name="userId" value={userId} />
              <button type="submit" disabled={removing} className="btn btn-secondary text-bad-strong">Remove {name.split(" ")[0]}</button>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>Keep</button>
            </form>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>Remove</button>
          ))}
        </div>
      </div>
      {role === "technician" && (
        <form onSubmit={onDesk} className="mt-3 sm:pl-13">
          <input type="hidden" name="userId" value={userId} />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" role="switch" name="deskAccess" defaultChecked={deskAccess} disabled={savingDesk} onChange={autosave} className="peer sr-only" />
            <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:bg-chrome peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
            Front desk tools: prices, parts and invoices
          </label>
        </form>
      )}
      {resetState.password && <Credentials login={resetState.login!} password={resetState.password} intro="New temporary password. They must choose their own at next sign in." />}
      <div className="sm:pl-13"><Notice state={deskState} /><Notice state={roleState} /><Notice state={removeState} /></div>
    </li>
  );
}

export function StaffLoginForm() {
  const [state, onSubmit, pending] = useSubmit<Result>(createStaff, {});
  return (
    <div className="p-5">
      <h3 className="text-[1.5rem]">Make a login now</h3>
      <p className="mt-1 mb-4 text-sm text-muted">No email needed. They sign in with a staff ID.</p>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className="input" name="name" autoComplete="off" required /></Field>
        <Field label="Login name"><input className="input" name="username" autoComplete="off" autoCapitalize="none" placeholder="Optional" /></Field>
        <Field label="Role"><select className="input" name="role" defaultValue="technician">{roleOptions}</select></Field>
        <Field label="Temporary password"><input className="input" name="password" autoComplete="off" placeholder="Made for you if blank" /></Field>
        <div className="sm:col-span-2"><button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Creating" : "Create login"}</button></div>
      </form>
      <div className="mt-2"><Notice state={state} /></div>
      {state.password && <Credentials login={state.login!} password={state.password} intro="Give them these. They choose their own password the first time they sign in. This is shown only now." />}
    </div>
  );
}

export function InviteForm() {
  const [state, onSubmit, pending] = useSubmit<Result>(inviteStaff, {});
  const [copied, setCopied] = useState("");
  return (
    <div className="p-5">
      <h3 className="text-[1.5rem]">Invite by email</h3>
      <p className="mt-1 mb-4 text-sm text-muted">You get a link to send them. It works once, for 7 days.</p>
      <form onSubmit={onSubmit} className="grid gap-3">
        <Field label="Email"><input className="input" type="email" name="email" required /></Field>
        <Field label="Role"><select className="input" name="role" defaultValue="technician">{roleOptions}</select></Field>
        <div><button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Creating" : "Create invite link"}</button></div>
      </form>
      <div className="mt-2"><Notice state={state} /></div>
      {state.link && (
        <div role="status" className="mt-3 rounded-md border border-line-strong bg-surface p-3 text-sm">
          <p className="mb-2 font-medium">Send this link to them yourself. It works once, for 7 days, and is shown only now.</p>
          <div className="flex gap-2">
            <input readOnly value={state.link} aria-label="Invite link" onFocus={(e) => e.target.select()} className="input" />
            <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(state.link!).then(() => setCopied(state.link!))}>
              {copied === state.link ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PendingInvite({ id, email, role, expires }: { id: string; email: string; role: Role; expires: string }) {
  const [state, onSubmit, pending] = useSubmit<Result>(revokeInvite, {});
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0">
        <span className="block truncate font-medium">{email}</span>
        <span className="block text-sm text-muted">{roleName[role]} · expires {expires}</span>
      </span>
      <form onSubmit={onSubmit}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" disabled={pending} className="btn btn-quiet">Cancel invite</button>
      </form>
      <Notice state={state} />
    </li>
  );
}
