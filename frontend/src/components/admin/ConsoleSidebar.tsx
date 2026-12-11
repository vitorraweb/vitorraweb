"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutGrid, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { APP_AREAS, appFor, visibleApps } from "@/lib/admin-apps";
import type { AdminUser } from "@/lib/auth";
import { ALERT_COUNTS_EVENT } from "@/components/admin/NotificationBell";

/* ─── The console's left rail (new look, large screens) ───────────────────────
   Every app the person can open, grouped by area, with the current app open
   to show its own menu, so nobody hunts through the launcher to change
   screens. It can fold to icons (remembered per browser). Access rules come
   from the app registry, exactly as for the launcher and the palette.      */

const FOLD_KEY = "vitorra_console_sidebar";

export function ConsoleSidebar({ user, pathname }: { user: AdminUser; pathname: string }) {
  const [folded, setFolded] = useState(false);
  // Unread alerts per app, shared by the bell each time it checks.
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    const on = (e: Event) => setCounts((e as CustomEvent<Record<string, number>>).detail ?? {});
    window.addEventListener(ALERT_COUNTS_EVENT, on);
    return () => window.removeEventListener(ALERT_COUNTS_EVENT, on);
  }, []);
  useEffect(() => {
    try { setFolded(localStorage.getItem(FOLD_KEY) === "folded"); } catch { /* private mode */ }
  }, []);
  const toggle = () => {
    setFolded((f) => {
      try { if (f) localStorage.removeItem(FOLD_KEY); else localStorage.setItem(FOLD_KEY, "folded"); } catch { /* */ }
      return !f;
    });
  };

  const apps = visibleApps(user);
  const current = appFor(pathname);
  const matches = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // The most specific item wins (/admin/people/calendar lights "Leave calendar", not "Overview").
  const isActive = (href: string, siblings: { href: string }[]) =>
    matches(href) && !siblings.some((i) => i.href.length > href.length && i.href.startsWith(href) && matches(i.href));

  return (
    <aside
      aria-label="Console navigation"
      className={`c-rail sticky top-[46px] hidden h-[calc(100vh-46px)] shrink-0 flex-col overflow-y-auto border-r border-line bg-paper lg:flex ${folded ? "w-[4.25rem]" : "w-[15.5rem]"}`}
    >
      <nav className="flex-1 px-2.5 py-3">
        <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined} title="Home" className="c-rail-link">
          <LayoutGrid className="size-[18px] shrink-0" aria-hidden="true" />
          {!folded && <span>Home</span>}
        </Link>
        {APP_AREAS.map((area) => {
          const inArea = apps.filter((a) => a.area === area);
          if (!inArea.length) return null;
          return (
            <div key={area} className="mt-4">
              {!folded ? <p className="c-rail-area">{area}</p> : <span aria-hidden="true" className="mx-3 mb-2 block h-px bg-line" />}
              <ul className="space-y-0.5">
                {inArea.map((app) => {
                  const open = current?.id === app.id;
                  return (
                    <li key={app.id}>
                      <Link
                        href={app.items[0].href}
                        title={folded ? app.name : app.blurb}
                        data-open={open || undefined}
                        className="c-rail-link"
                      >
                        <span className="relative shrink-0">
                          <app.icon className="size-[18px]" aria-hidden="true" />
                          {folded && (counts[app.id] ?? 0) > 0 && <span className="absolute -right-1 -top-1 size-2 rounded-full" style={{ background: "var(--o-danger)" }} aria-hidden="true" />}
                        </span>
                        {!folded && <span className="truncate">{app.name}</span>}
                        {!folded && (counts[app.id] ?? 0) > 0 && (
                          <span className="c-rail-count" aria-label={`${counts[app.id]} new`}>{counts[app.id] > 99 ? "99+" : counts[app.id]}</span>
                        )}
                      </Link>
                      {open && !folded && app.items.length > 1 && (
                        <ul className="c-rail-sub">
                          {app.items.map((item) => (
                            <li key={item.href}>
                              <Link href={item.href} aria-current={isActive(item.href, app.items) ? "page" : undefined} className="c-rail-sublink">
                                {item.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line p-2.5">
        <button type="button" onClick={toggle} className="c-rail-link w-full" aria-label={folded ? "Expand the menu" : "Fold the menu"} title={folded ? "Expand the menu" : "Fold the menu"}>
          {folded ? <PanelLeftOpen className="size-[18px]" aria-hidden="true" /> : <><PanelLeftClose className="size-[18px]" aria-hidden="true" /><span>Fold menu</span></>}
        </button>
      </div>
    </aside>
  );
}
