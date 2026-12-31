"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, BellRing, CalendarDays, ClipboardList, Columns3, Compass, House, LogOut, Menu, Package, Plus, Search, Settings, User, Users, X } from "lucide-react";
import { replayTours } from "@/app/(app)/tour-actions";
import { signOut } from "@/app/(auth)/actions";
import type { Role } from "@/lib/types";
import { Glide } from "./motion/glide";
import { Logo } from "./ui";

const items = [
  { href: "/dashboard", label: "Today", icon: House },
  { href: "/board", label: "Board", icon: Columns3 },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/customers", label: "Customers", icon: Users, deskOnly: true },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, deskOnly: true },
  { href: "/due", label: "Due soon", icon: BellRing, deskOnly: true },
  { href: "/inventory", label: "Inventory", icon: Package, deskOnly: true },
  { href: "/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, ownerOnly: true },
] as const;

const roleName: Record<Role, string> = { owner: "Owner", service_writer: "Service writer", technician: "Technician" };

export function Shell({ shopName, user, role, baseRole, children }: { shopName: string; user: string; role: Role; baseRole: Role; children: React.ReactNode }) {
  const nav = items.filter((item) => (!("ownerOnly" in item) || role === "owner") && (!("deskOnly" in item) || role !== "technician"));
  const path = usePathname();
  const [more, setMore] = useState(false);
  const active = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/customers" && path.startsWith("/vehicles"));

  return (
    <div className="min-h-dvh">
      {/* Laptop: one floating bar. The sections sit in an oval in the middle; the current one opens out with its name. */}
      <header className="no-print sticky top-0 z-30 hidden px-6 pt-4 pb-2 lg:block">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-4 rounded-full border border-line bg-surface/90 pr-2.5 pl-6 shadow-[var(--shadow-card)] backdrop-blur-md">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-3">
            <Logo />
            <span className="hidden max-w-40 truncate border-l border-line pl-3 text-sm text-muted xl:block" title={shopName}>{shopName}</span>
          </Link>
          <nav aria-label="Main" className="mx-auto">
            <Glide tone="ink" className="rounded-full bg-sunken p-1 ring-1 ring-line ring-inset">
            <ul className="flex items-center gap-1">
              {nav.map(({ href, label, icon: Icon }) => {
                const on = active(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      data-tour={`nav-${href.slice(1)}`}
                      aria-current={on ? "page" : undefined}
                      aria-label={label}
                      title={label}
                      className={`flex h-10 items-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out ${on ? "px-4 text-surface" : "w-10 justify-center text-ink-2 hover:text-ink 2xl:w-auto 2xl:px-3.5"}`}
                    >
                      <Icon size={18} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
                      <span className={on ? "" : "hidden 2xl:inline"}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            </Glide>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <TopSearch />
            {role !== "technician" && <QuickNew />}
            <Account user={user} role={role} baseRole={baseRole} />
          </div>
        </div>
      </header>

      {/* Phone: logo, shop and a search button. */}
      <div className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md lg:hidden">
        <Link href="/dashboard"><Logo className="text-[1.5rem]" /></Link>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-muted">{shopName}</span>
          <Link href="/search" aria-label="Search" className="btn-icon size-10"><Search size={18} aria-hidden="true" /></Link>
        </span>
      </div>

      <main className="mx-auto w-full max-w-[90rem] px-4 pt-6 pb-32 lg:px-10 lg:pt-6 lg:pb-16">{children}</main>

      {/* Phone: a floating tab bar. */}
      <nav aria-label="Main" className="no-print fixed inset-x-3 bottom-3 z-20 rounded-[1.75rem] border border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] text-ink shadow-[var(--shadow-float)] backdrop-blur-md lg:hidden">
        {more && (
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {nav.slice(4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-sm font-medium hover:bg-sunken">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <Link href="/profile" onClick={() => setMore(false)} className="col-span-2 flex min-h-12 items-center rounded-2xl px-3 text-sm font-medium hover:bg-sunken">Your profile</Link>
            <button type="button" onClick={() => signOut()} className="col-span-2 min-h-12 rounded-2xl px-3 text-left text-sm font-medium hover:bg-sunken">
              Sign out {user}
            </button>
          </div>
        )}
        <div className="grid auto-cols-fr grid-flow-col gap-1 p-1.5">
          {nav.slice(0, 4).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              data-tour={`nav-${href.slice(1)}`}
              onClick={() => setMore(false)}
              aria-current={active(href) ? "page" : undefined}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[0.6875rem] font-semibold text-muted transition-colors aria-[current=page]:bg-chrome aria-[current=page]:text-surface"
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Link>
          ))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[0.6875rem] font-semibold text-muted">
            {more ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            More
          </button>
        </div>
      </nav>
    </div>
  );
}

/** One box for customers, plates, VINs, phones and order numbers. A round button that opens into a field; press / from anywhere. */
function TopSearch() {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const focus = () => { setOpen(true); requestAnimationFrame(() => box.current?.focus()); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && !t.isContentEditable) { e.preventDefault(); setOpen(true); requestAnimationFrame(() => box.current?.focus()); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <form
      role="search"
      className={`relative flex h-11 items-center transition-[width] duration-300 ease-out ${open ? "w-72" : "w-11"}`}
      onSubmit={(e) => { e.preventDefault(); const q = box.current?.value.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`); }}
    >
      <button type="button" aria-label="Search" title="Search (press /)" onClick={focus} className={`btn-icon absolute top-0 left-0 z-10 ${open ? "pointer-events-none" : ""}`}>
        <Search size={18} aria-hidden="true" />
      </button>
      <input
        ref={box}
        name="q"
        type="search"
        aria-label="Search everything"
        placeholder="Name, plate, VIN or order"
        tabIndex={open ? 0 : -1}
        onBlur={(e) => { if (!e.currentTarget.value) setOpen(false); }}
        onKeyDown={(e) => { if (e.key === "Escape") { e.currentTarget.value = ""; setOpen(false); } }}
        className={`input h-11 rounded-full pl-12 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
    </form>
  );
}

/** Start the common things from anywhere. */
function QuickNew() {
  const [open, setOpen] = useState(false);
  const links = [["Repair order", "/orders?new=1"], ["Customer and car", "/customers"], ["Appointment", "/appointments"], ["Part", "/inventory"]] as const;
  return (
    <div className="relative">
      {open && <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />}
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label="New" title="New" onClick={() => setOpen(!open)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="btn-icon relative z-50 aria-expanded:bg-chrome aria-expanded:text-surface">
        <Plus size={20} aria-hidden="true" className={`transition-transform duration-300 ${open ? "rotate-45" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="rise-in absolute top-full right-0 z-50 mt-3 w-56 overflow-hidden rounded-2xl bg-surface p-1.5 shadow-float">
          <p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-muted">Start something new</p>
          <Glide tone="none" radius="0.75rem">
            {links.map(([label, href]) => (
              <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-medium">{label}</Link>
            ))}
          </Glide>
        </div>
      )}
    </div>
  );
}

function Account({ user, role, baseRole }: { user: string; role: Role; baseRole: Role }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  return (
    <div className="relative">
      {menu && <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setMenu(false)} />}
      <button type="button" data-tour="account" aria-haspopup="menu" aria-expanded={menu} aria-label={`${user}, account`} onClick={() => setMenu(!menu)} onKeyDown={(e) => e.key === "Escape" && setMenu(false)} className="relative z-50 grid size-11 place-items-center rounded-full bg-brand font-semibold text-chrome ring-2 ring-surface transition-transform hover:scale-105">
        {user.trim().charAt(0).toUpperCase()}
      </button>
      {menu && (
        <div role="menu" className="rise-in absolute top-full right-0 z-50 mt-3 w-64 overflow-hidden rounded-2xl bg-surface p-1.5 text-ink shadow-float">
          <p className="px-3 pt-2 font-semibold">{user}</p>
          <p className="px-3 pb-2 text-xs text-muted">{roleName[baseRole]}{role !== baseRole ? " with front desk tools" : ""}</p>
          <Glide tone="none" radius="0.75rem">
          <Link role="menuitem" href="/profile" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium">
            <User size={16} aria-hidden="true" />Your profile
          </Link>
          {role === "owner" && (
            <Link role="menuitem" href="/settings" onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium">
              <Settings size={16} aria-hidden="true" />Shop and staff settings
            </Link>
          )}
          <button type="button" role="menuitem" onClick={() => { setMenu(false); void replayTours().then(() => router.refresh()); }} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium">
            <Compass size={16} aria-hidden="true" />Take the tour again
          </button>
          <button type="button" role="menuitem" onClick={() => signOut()} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium">
            <LogOut size={16} aria-hidden="true" />Sign out
          </button>
          </Glide>
        </div>
      )}
    </div>
  );
}
