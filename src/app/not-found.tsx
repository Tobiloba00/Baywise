import Link from "next/link";
import { EmptyState, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 pt-20 text-center">
      <Logo />
      <EmptyState title="We couldn't find that page" action={<Link href="/dashboard" className="btn btn-primary">Go to your shop</Link>}>
        The link may be old, or the record may belong to another shop.
      </EmptyState>
    </main>
  );
}
