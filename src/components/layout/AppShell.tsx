"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen, Castle, Dices, Gem, Globe, Hammer, LayoutDashboard, LogOut, Menu, NotebookPen, Settings, Skull, Sparkles, Swords, Users, X,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
import { NAV, NAV_GROUPS, type NavItem } from "@/lib/navigation";

const ICONS: Record<string, LucideIcon> = { BookOpen, Castle, Dices, Gem, Globe, Hammer, LayoutDashboard, NotebookPen, Settings, Skull, Sparkles, Swords, Users };

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = Object.keys(NAV_GROUPS) as NavItem["group"][];
  return (
    <nav className="flex flex-col gap-5" aria-label="Ana menü">
      {groups.map((g) => (
        <div key={g}>
          <p className="font-display mb-1.5 px-3 text-[10px] uppercase tracking-[0.3em] text-text-faint">{NAV_GROUPS[g]}</p>
          <ul className="flex flex-col gap-0.5">
            {NAV.filter((n) => n.group === g).map((n) => {
              const Icon = ICONS[n.icon];
              const active = pathname === n.href || pathname.startsWith(n.href + "/");
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      active ? "bg-surface-3 text-gold-bright" : "text-text-muted hover:bg-surface-2 hover:text-parchment",
                    )}
                  >
                    {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-gold" />}
                    <Icon size={17} strokeWidth={1.6} className={active ? "text-gold" : "text-text-faint group-hover:text-gold-dim"} />
                    <span className="flex-1">{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-3">
      <span className="grid h-9 w-9 place-items-center rounded-md border border-gold-dim/60 bg-gradient-to-b from-surface-3 to-night font-display text-lg text-gold-bright shadow-[0_0_18px_-6px_rgba(201,164,92,0.6)]">
        C
      </span>
      <span className="font-display text-gilded text-lg font-semibold tracking-[0.18em]">CHRONICLES</span>
    </Link>
  );
}

export function AppShell({ user, children }: { user: { displayName: string; email: string }; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  const footer = (
    <div className="border-t border-line pt-4">
      <div className="flex items-center gap-3 px-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-bordo/60 text-xs font-semibold text-parchment ring-1 ring-bordo-bright/50">
          {user.displayName.slice(0, 1).toLocaleUpperCase("tr")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-parchment">{user.displayName}</p>
          <p className="truncate text-xs text-text-faint">{user.email}</p>
        </div>
        <form action="/api/auth/logout" method="post">
          <button type="submit" title="Çıkış yap" aria-label="Çıkış yap" className="rounded-md p-1.5 text-text-faint hover:bg-surface-2 hover:text-bordo-bright">
            <LogOut size={16} />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr] print:block">
      {/* Masaüstü kenar çubuğu */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-night/80 px-3 py-6 backdrop-blur lg:flex print:!hidden">
        <Brand />
        <div className="flex-1">
          <NavLinks />
        </div>
        {footer}
      </aside>

      {/* Mobil üst çubuk */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-night/90 px-4 py-3 backdrop-blur lg:hidden print:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} aria-label="Menüyü aç" className="rounded-md p-2 text-text-muted hover:text-gold-bright">
          <Menu size={22} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/80 backdrop-blur-sm animate-fade-in" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col gap-6 overflow-y-auto border-r border-line bg-night px-3 py-5 animate-rise">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} aria-label="Menüyü kapat" className="rounded-md p-2 text-text-muted hover:text-gold-bright">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1">
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
            {footer}
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-10 print:p-0">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
