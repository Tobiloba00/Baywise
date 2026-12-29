"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, ChevronsUpDown, Compass, CalendarDays, ClipboardList, Columns3, House, LogOut, Menu, Package, Plus, Search, Settings, User, Users, X } from "lucide-react";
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
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-chrome text-surface lg:flex">
        <div className="px-5 pt-6 pb-6">
          <Link href="/dashboard" className="text-surface"><Logo markClass="text-brand" /></Link>
          <p className="mt-5 flex items-center gap-2 truncate text-sm text-surface/70" title={shopName}><span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-ok" />{shopName}</p>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map(([title, list]) => list.length > 0 && (
            <div key={title} className="mb-6">
              <p className="mb-2 px-3 text-[0.75rem] font-semibold tracking-wide text-surface/45">{title}</p>
              <ul className="space-y-1">
                {list.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      data-tour={`nav-${href.slice(1)}`}
                      aria-current={active(href) ? "page" : undefined}
                      className="group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium text-surface/75 transition-colors hover:bg-surface/8 hover:text-surface aria-[current=page]:bg-surface aria-[current=page]:text-ink"
                    >
                      <Icon size={18} strokeWidth={1.9} aria-hidden="true" className="group-aria-[current=page]:text-ink" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="relative border-t border-surface/10 p-3">
          {menu && <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setMenu(false)} />}
          {menu && (
            <div role="menu" className="absolute inset-x-3 bottom-full z-50 mb-2 overflow-hidden rounded-2xl bg-surface p-1.5 text-ink shadow-float">
              <p className="truncate px-3 py-2 text-xs text-muted">{user} &middot; {roleName[baseRole]}</p>
              <Link role="menuitem" href="/profile" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-sunken">
                <User size={16} aria-hidden="true" />Your profile
              </Link>
              {role === "owner" && (
                <Link role="menuitem" href="/settings" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-sunken">
                  <Settings size={16} aria-hidden="true" />Shop and staff settings
                </Link>
              )}
              <button type="button" role="menuitem" onClick={() => { setMenu(false); void replayTours().then(() => router.refresh()); }} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium hover:bg-sunken">
                <Compass size={16} aria-hidden="true" />Take the tour again
              </button>
              <button type="button" role="menuitem" onClick={() => signOut()} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium hover:bg-sunken">
                <LogOut size={16} aria-hidden="true" />Sign out
              </button>
            </div>
          )}
          <button type="button" data-tour="account" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} onKeyDown={(e) => e.key === "Escape" && setMenu(false)} className="relative z-50 flex w-full min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-surface/8 aria-expanded:bg-surface/8">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-chrome">{user.trim().charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[0.8125rem] font-semibold">{user}</span>
              <span className="block truncate text-xs text-surface/55">{roleName[baseRole]}{role !== baseRole ? " + front desk" : ""}</span>
            </span>
            <ChevronsUpDown size={14} className="shrink-0 text-surface/55" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Phone: logo, shop and a search button. */}
      <div className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-chrome px-4 text-surface lg:hidden">
        <Link href="/dashboard"><Logo markClass="text-brand" className="text-[1.5rem]" /></Link>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-surface/70">{shopName}</span>
          <Link href="/search" aria-label="Search" className="grid size-11 place-items-center rounded-full hover:bg-surface/10"><Search size={20} aria-hidden="true" /></Link>
        </span>
      </div>

      {/* Laptop: a top bar with one search for everything and a quick "New" menu. */}
      <div className="no-print sticky top-0 z-20 hidden h-16 items-center gap-4 border-b border-line bg-paper/95 px-10 lg:ml-60 lg:flex">
        <TopSearch />
        {role !== "technician" && <QuickNew />}
      </div>

      <main className="mx-auto w-full max-w-[84rem] px-4 pt-6 pb-28 lg:pt-8 lg:pr-10 lg:pb-16 lg:pl-[17.5rem]">{children}</main>

      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line-strong bg-surface/95 pb-[env(safe-area-inset-bottom)] text-ink lg:hidden">
        {more && (
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {nav.slice(4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-sunken">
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

/** One box for customers, plates, VINs, phones and order numbers. Press / to jump to it. */
function TopSearch() {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && !t.isContentEditable) { e.preventDefault(); box.current?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <form role="search" className="relative w-full max-w-xl" onSubmit={(e) => { e.preventDefault(); const q = box.current?.value.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`); }}>
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      <input ref={box} name="q" type="search" aria-label="Search everything" placeholder="Search customers, plates, VINs or order numbers" className="input rounded-full pr-12 pl-11" />
      <kbd className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 rounded-md border border-line-strong px-1.5 font-mono text-xs text-muted">/</kbd>
    </form>
  );
}

/** Start the common things from anywhere. */
function QuickNew() {
  const [open, setOpen] = useState(false);
  const links = [["Repair order", "/orders?new=1"], ["Customer and car", "/customers"], ["Appointment", "/appointments"], ["Part", "/inventory"]] as const;
  return (
    <div className="relative ml-auto">
      {open && <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />}
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="btn btn-secondary relative z-50"><Plus size={18} aria-hidden="true" />New</button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl bg-surface p-1.5 shadow-float">
          {links.map(([label, href]) => (
            <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-medium hover:bg-sunken">{label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}
