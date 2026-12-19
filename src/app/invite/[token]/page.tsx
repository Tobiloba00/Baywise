import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, Logo, Skeleton } from "@/components/ui";
import { roleName } from "@/lib/data";
import { getSession } from "@/lib/session";
import type { Role } from "@/lib/types";
import { signOut } from "../../(auth)/actions";
import { AuthForm } from "../../(auth)/auth-form";

export const metadata: Metadata = { title: "Join a shop", referrer: "no-referrer", robots: { index: false, follow: false } };

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { supabase, user, member } = await getSession();
  const { data, error } = await supabase.rpc("invite_preview", { invite_token: token });
  if (error) throw new Error("Could not check this invite.");
  const invite = (data as { shop_name: string; email: string; role: Role }[])[0];

  if (!invite) {
    return <EmptyState title="This invite is no longer valid" action={<Link href="/sign-in" className="btn btn-secondary">Sign in</Link>}>It may have been used, replaced or expired. Ask the shop owner for a new link.</EmptyState>;
  }

  const matches = user?.email?.toLowerCase() === invite.email;
  return (
    <>
      <h1 className="mt-10 text-2xl font-semibold">Join {invite.shop_name}</h1>
      <p className="mt-1 mb-6 text-sm text-muted">You were invited as {roleName[invite.role].toLowerCase()}, using {invite.email}.</p>
      {!user ? (
        <>
          <AuthForm mode="join" invite={token} email={invite.email} />
          <p className="mt-4 text-center text-sm">Already have an account? <Link href={`/sign-in?next=/invite/${token}`} className="link">Sign in</Link></p>
        </>
      ) : matches && !member ? (
        <AuthForm mode="accept" invite={token} name={user.user_metadata.name} />
      ) : (
        <>
          <p className="rounded-[10px] bg-warn-soft px-3 py-2 text-sm text-warn">
            {member ? "This account already belongs to a shop." : `You are signed in as ${user.email}. Sign out, then open this link again.`}
          </p>
          <form action={signOut} className="mt-4"><button className="btn btn-secondary w-full">Sign out</button></form>
        </>
      )}
    </>
  );
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      <Logo />
      <Suspense fallback={<div className="mt-10"><Skeleton rows={3} /></div>}>
        <Invite params={params} />
      </Suspense>
    </main>
  );
}
