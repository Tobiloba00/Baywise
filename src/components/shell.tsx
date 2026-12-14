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
    <div className="min-h-dvh lg:flex">
      <aside className="no-print hidden w-60 shrink-0 bg-ink text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col [&_:focus-visible]:outline-mark">
        <Link href="/dashboard" className="px-5 pt-5 pb-1"><Logo markClass="text-mark" /></Link>
        <p className="px-5 pb-5 text-sm text-white/70">{shopName}</p>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className="flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-white/85 hover:bg-white/10 aria-[current=page]:bg-mark aria-[current=page]:font-extrabold aria-[current=page]:text-ink"
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <p className="border-t border-white/20 px-5 py-4 text-sm">
          <span className="block font-bold">{user}</span>
          <button type="button" onClick={() => signOut()} className="min-h-8 text-white/70 hover:text-mark">Sign out</button>
        </p>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="no-print flex h-14 items-center justify-between bg-ink px-4 text-white lg:hidden [&_:focus-visible]:outline-mark">
          <Link href="/dashboard"><Logo markClass="text-mark" /></Link>
          <span className="truncate pl-3 text-sm text-white/70">{shopName}</span>
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t-4 border-mark bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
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
        <div className="grid auto-cols-fr grid-flow-col">
          {nav.slice(0, 4).map(({ href, label, short, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMore(false)}
              aria-current={active(href) ? "page" : undefined}
              className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted aria-[current=page]:bg-mark aria-[current=page]:font-extrabold aria-[current=page]:text-ink"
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
