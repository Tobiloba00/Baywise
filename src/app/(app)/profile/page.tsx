import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { requireMember } from "@/lib/session";
import { NameForm, PasswordForm } from "./forms";

export const metadata: Metadata = { title: "Your profile" };

const roleName = { owner: "Owner", service_writer: "Service writer", technician: "Technician" } as const;

export default async function ProfilePage() {
  const { user, name, baseRole, deskAccess, shop, mustChange } = await requireMember(undefined, { allowTemporaryPassword: true });
  const who = user.email.endsWith(".invalid") ? "Signed in with a staff login" : user.email;
  return (
    <>
      <PageHeader title="Your profile" meta={`${who}. ${roleName[baseRole]}${deskAccess ? " with front desk access" : ""} at ${shop.name}.`} />
      {mustChange && (
        <p role="status" className="mb-6 max-w-5xl rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm font-medium text-accent-strong">
          You are using a temporary password. Choose your own below to continue.
        </p>
      )}
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-2">
        <Panel title="Name"><NameForm name={name} /></Panel>
        <Panel title="Password"><PasswordForm /></Panel>
      </div>
    </>
  );
}
