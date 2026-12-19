import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo, Skeleton } from "@/components/ui";
import { getSession } from "@/lib/session";
import { signOut } from "../(auth)/actions";
import { AuthForm } from "../(auth)/auth-form";

export const metadata: Metadata = { title: "Set up your shop" };

async function Setup() {
  const { user, member } = await getSession();
  if (!user) redirect("/sign-in");
  if (member) redirect("/dashboard");
  return (
    <>
      <p className="mt-1 mb-6 text-sm text-muted">Signed in as {user.email}. If someone invited you, open their invite link instead.</p>
      <AuthForm mode="create-shop" name={user.user_metadata.name} shop={user.user_metadata.shop} />
      <form action={signOut} className="mt-4 text-center"><button className="btn btn-quiet">Sign out</button></form>
    </>
  );
}

export default function Onboarding() {
  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      <Logo />
      <h1 className="mt-10 font-display text-4xl font-bold tracking-[-0.03em]">Set up your shop</h1>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Setup />
      </Suspense>
    </main>
  );
}
