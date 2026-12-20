import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { requireMember } from "@/lib/session";
import { NameForm, PasswordForm } from "./forms";

export const metadata: Metadata = { title: "Your profile" };

const roleName = { owner: "Owner", service_writer: "Service writer", technician: "Technician" } as const;

export default async function ProfilePage() {
  const { user, name, role, shop } = await requireMember();
  return (
    <>
      <PageHeader title="Your profile" meta={`${user.email}. ${roleName[role]} at ${shop.name}.`} />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-2">
        <Panel title="Name"><NameForm name={name} /></Panel>
        <Panel title="Password"><PasswordForm /></Panel>
      </div>
    </>
  );
}
