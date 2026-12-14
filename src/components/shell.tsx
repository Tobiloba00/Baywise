"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, CalendarDays, ClipboardList, Columns3, House, Menu, Package, Settings, Users, X } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import type { Role } from "@/lib/types";
import { Logo } from "./ui";

const items = [
  { href: "/dashboard", label: "Today", icon: House },
  { href: "/board", label: "Job board", icon: Columns3 },
  { href: "/orders", label: "Repair orders", short: "Orders", icon: ClipboardList },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, ownerOnly: true },
];

export function Shell({ shopName, user, role, children }: { shopName: string; user: string; role: Role; children: React.ReactNode }) {
  const nav = items.filter((item) => !item.ownerOnly || role === "owner");
  const path = usePathname();
  const [more, setMore] = useState(false);
  const active = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/customers" && path.startsWith("/vehicles"));

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="no-print hidden w-60 shrink-0 border-r border-line bg-sunken lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <Link href="/dashboard" className="px-5 pt-5 pb-1"><Logo /></Link>
        <p className="px-5 pb-5 text-sm text-muted">{shopName}</p>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className="flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-ink-2 hover:bg-paper aria-[current=page]:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_3px_0_0_var(--color-accent)]"
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <p className="border-t border-line px-5 py-4 text-sm">
          <span className="block font-medium">{user}</span>
          <button type="button" onClick={() => signOut()} className="min-h-8 text-muted hover:text-ink">Sign out</button>
        </p>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="no-print flex h-14 items-center justify-between border-b border-line bg-paper px-4 lg:hidden">
          <Link href="/dashboard"><Logo /></Link>
          <span className="truncate pl-3 text-sm text-muted">{shopName}</span>
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line-strong bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {more && (
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {nav.slice(4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-sunken">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <button type="button" onClick={() => signOut()} className="col-span-2 min-h-12 rounded-md border-t border-line px-3 text-left text-sm font-medium hover:bg-sunken">
              Sign out {user}
            </button>
          </div>
        )}
        <div className="grid grid-cols-5">
          {nav.slice(0, 4).map(({ href, label, short, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMore(false)}
              aria-current={active(href) ? "page" : undefined}
              className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent"
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {short ?? label}
            </Link>
          ))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted">
            {more ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            More
          </button>
        </div>
      </nav>
    </div>
  );
}
