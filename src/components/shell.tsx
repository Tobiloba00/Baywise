"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, ChevronsUpDown, Compass, CalendarDays, ClipboardList, Columns3, House, LogOut, Menu, Package, Settings, User, Users, X } from "lucide-react";
import { replayTours } from "@/app/(app)/tour-actions";
import { signOut } from "@/app/(auth)/actions";
import type { Role } from "@/lib/types";
import { Logo } from "./ui";

const items = [
  { href: "/dashboard", label: "Today", icon: House, group: "main" },
  { href: "/board", label: "Board", icon: Columns3, group: "main" },
  { href: "/orders", label: "Orders", icon: ClipboardList, group: "main" },
  { href: "/customers", label: "Customers", icon: Users, group: "main", deskOnly: true },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, group: "main", deskOnly: true },
  { href: "/inventory", label: "Inventory", icon: Package, group: "other", deskOnly: true },
  { href: "/reports", label: "Reports", icon: BarChart3, group: "other", ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, group: "other", ownerOnly: true },
] as const;

const roleName: Record<Role, string> = { owner: "Owner", service_writer: "Service writer", technician: "Technician" };

export function Shell({ shopName, user, role, baseRole, children }: { shopName: string; user: string; role: Role; baseRole: Role; children: React.ReactNode }) {
  const nav = items.filter((item) => (!("ownerOnly" in item) || role === "owner") && (!("deskOnly" in item) || role !== "technician"));
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [menu, setMenu] = useState(false);
  const active = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/customers" && path.startsWith("/vehicles"));
  const groups = [["Main menu", nav.filter((n) => n.group === "main")], ["Others", nav.filter((n) => n.group === "other")]] as const;

  return (
    <div className="min-h-dvh">
      {/* Laptop: a sidebar with the sections, the shop and who is signed in. */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line-strong bg-surface lg:flex">
        <div className="px-6 pt-6 pb-5">
          <Link href="/dashboard"><Logo /></Link>
          <p className="mt-4 truncate rounded-lg bg-sunken px-3 py-2 text-sm font-medium text-ink-2" title={shopName}>{shopName}</p>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-4 pb-4">
          {groups.map(([title, list]) => list.length > 0 && (
            <div key={title} className="mb-6">
              <p className="mb-2 px-3 text-xs font-semibold text-muted">{title}</p>
              <ul className="space-y-1">
                {list.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      data-tour={`nav-${href.slice(1)}`}
                      aria-current={active(href) ? "page" : undefined}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium text-ink-2 transition-colors hover:bg-sunken aria-[current=page]:bg-chrome aria-[current=page]:text-surface"
                    >
                      <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="relative border-t border-line p-3">
          {menu && <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setMenu(false)} />}
          {menu && (
            <div role="menu" className="absolute inset-x-3 bottom-full z-50 mb-2 overflow-hidden rounded-xl border border-line-strong bg-surface p-1 shadow-float">
              <p className="truncate px-3 py-2 text-xs text-muted">{user} &middot; {roleName[baseRole]}</p>
              <Link role="menuitem" href="/profile" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium hover:bg-sunken">
                <User size={16} aria-hidden="true" />Your profile
              </Link>
              {role === "owner" && (
                <Link role="menuitem" href="/settings" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium hover:bg-sunken">
                  <Settings size={16} aria-hidden="true" />Shop and staff settings
                </Link>
              )}
              <button type="button" role="menuitem" onClick={() => { setMenu(false); void replayTours().then(() => router.refresh()); }} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium hover:bg-sunken">
                <Compass size={16} aria-hidden="true" />Take the tour again
              </button>
              <button type="button" role="menuitem" onClick={() => signOut()} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium hover:bg-sunken">
                <LogOut size={16} aria-hidden="true" />Sign out
              </button>
            </div>
          )}
          <button type="button" data-tour="account" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} onKeyDown={(e) => e.key === "Escape" && setMenu(false)} className="relative z-50 flex w-full min-h-11 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-sunken aria-expanded:bg-sunken">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-chrome text-sm font-semibold text-surface">{user.trim().charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[0.8125rem] font-semibold">{user}</span>
              <span className="block truncate text-xs text-muted">{roleName[baseRole]}{role !== baseRole ? " + front desk" : ""}</span>
            </span>
            <ChevronsUpDown size={14} className="shrink-0 text-muted" aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="no-print flex h-14 items-center justify-between border-b border-line-strong bg-surface px-4 lg:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <span className="truncate pl-3 text-sm text-muted">{shopName}</span>
      </div>

      <main className="mx-auto w-full max-w-[84rem] px-4 pt-6 pb-28 lg:pt-10 lg:pr-10 lg:pb-16 lg:pl-[18.5rem]">{children}</main>

      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line-strong bg-surface pb-[env(safe-area-inset-bottom)] text-ink lg:hidden">
        {more && (
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {nav.slice(4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-sunken">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <Link href="/profile" onClick={() => setMore(false)} className="col-span-2 flex min-h-12 items-center rounded-lg border-t border-line px-3 text-sm font-medium hover:bg-sunken">Your profile</Link>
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
              data-tour={`nav-${href.slice(1)}`}
              onClick={() => setMore(false)}
              aria-current={active(href) ? "page" : undefined}
              className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-x-5 aria-[current=page]:before:top-0 aria-[current=page]:before:h-[3px] aria-[current=page]:before:rounded-b-sm aria-[current=page]:before:bg-chrome"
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
