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
  { href: "/board", label: "Board", icon: Columns3 },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/customers", label: "Customers", icon: Users, deskOnly: true },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, deskOnly: true },
  { href: "/inventory", label: "Inventory", icon: Package, deskOnly: true },
  { href: "/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, ownerOnly: true },
];

export function Shell({ shopName, user, role, children }: { shopName: string; user: string; role: Role; children: React.ReactNode }) {
  const nav = items.filter((item) => (!item.ownerOnly || role === "owner") && (!item.deskOnly || role !== "technician"));
  const path = usePathname();
  const [more, setMore] = useState(false);
  const active = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/customers" && path.startsWith("/vehicles"));

  return (
    <div className="min-h-dvh">
      {/* Laptop: one graphite bar carries the brand, the sections and who is signed in. */}
      <header className="no-print sticky top-0 z-30 hidden border-b border-line bg-surface text-ink lg:block">
        <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-8 px-10">
          <Link href="/dashboard" className="shrink-0"><Logo /></Link>
          <nav aria-label="Main" className="flex h-full min-w-0 flex-1 items-stretch gap-1">
            {nav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className="relative flex items-center px-3 text-[0.9375rem] font-medium text-muted transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:-bottom-px aria-[current=page]:after:h-[3px] aria-[current=page]:after:rounded-t-sm aria-[current=page]:after:bg-brand"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-4 text-sm">
            <span className="hidden max-w-48 truncate text-muted xl:block">{shopName}</span>
            <span className="grid size-8 place-items-center rounded-full bg-chrome font-display text-base font-bold text-white" title={user}>{user.trim().charAt(0).toUpperCase()}</span>
            <button type="button" onClick={() => signOut()} className="min-h-8 text-muted hover:text-ink">Sign out</button>
          </div>
        </div>
      </header>

      <div className="no-print flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <span className="truncate pl-3 text-sm text-muted">{shopName}</span>
      </div>

      <main className="mx-auto w-full max-w-[88rem] px-4 pt-6 pb-28 lg:px-10 lg:pt-10 lg:pb-16">{children}</main>

      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] text-ink lg:hidden">
        {more && (
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {nav.slice(4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-sunken">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <button type="button" onClick={() => signOut()} className="col-span-2 min-h-12 rounded-lg border-t border-line px-3 text-left text-sm font-medium hover:bg-sunken">
              Sign out {user}
            </button>
          </div>
        )}
        <div className="grid auto-cols-fr grid-flow-col">
          {nav.slice(0, 4).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMore(false)}
              aria-current={active(href) ? "page" : undefined}
              className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-x-5 aria-[current=page]:before:top-0 aria-[current=page]:before:h-[3px] aria-[current=page]:before:rounded-b-sm aria-[current=page]:before:bg-brand"
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Link>
          ))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted">
            {more ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            More
          </button>
        </div>
      </nav>
    </div>
  );
}
