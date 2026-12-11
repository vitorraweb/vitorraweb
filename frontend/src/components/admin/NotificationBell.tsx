"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, Check, X, MessageSquare, Handshake, ShoppingCart, Wallet, CalendarCheck, Briefcase, CheckSquare, Truck, Megaphone, BellRing, PhoneCall, DoorOpen,
} from "lucide-react";
import { apiAdmin } from "@/lib/auth";

type NotificationItem = {
  id: string;
  data: { title: string; body: string; url?: string; category?: string; app?: string };
  read_at: string | null;
  created_at: string;
};

/* ─── The bell: every console alert in one place ──────────────────────────────
   Unread first (or everything), an icon per kind, one click to the screen.
   When something new arrives while the console is open, a small card pops up
   in the corner (the browser alert covers the times it isn't). Polls every
   30 seconds and straight away when a browser alert lands or the tab comes
   back. Shares the per-app unread counts with the left rail.               */
const POLL_MS = 30_000;
export const ALERT_COUNTS_EVENT = "vitorra:alert-counts";

const KIND = {
  leads: MessageSquare, sales: Handshake, orders: ShoppingCart, approvals: Wallet, leave: CalendarCheck,
  hiring: Briefcase, tasks: CheckSquare, suppliers: Truck, screen: Megaphone, calls: PhoneCall, reception: DoorOpen,
} as const;

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"unread" | "all">("unread");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<NotificationItem | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null); // newest alert already known, so only new ones pop up

  const load = useCallback(() => {
    apiAdmin<{ data: NotificationItem[]; unread_count: number; by_app?: Record<string, number> }>("/notifications")
      .then((r) => {
        setItems(r.data);
        setUnread(r.unread_count);
        window.dispatchEvent(new CustomEvent(ALERT_COUNTS_EVENT, { detail: r.by_app ?? {} }));
        const newest = r.data[0];
        if (newest && seen.current !== null && newest.id !== seen.current && !newest.read_at && document.visibilityState === "visible") {
          setToast(newest);
        }
        if (newest) seen.current = newest.id;
        else if (seen.current === null) seen.current = "";
      })
      .catch(() => { /* a missed poll is not worth an error message */ });
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    const onWorker = (e: MessageEvent) => { if (e.data?.type === "vitorra:alert") load(); };
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onWorker);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onWorker);
    };
  }, [load]);

  // The pop-up leaves on its own after a few seconds (not while hovered).
  const [hovering, setHovering] = useState(false);
  useEffect(() => {
    if (!toast || hovering) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast, hovering]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const openItem = (n: NotificationItem) => {
    setOpen(false);
    setToast(null);
    if (!n.read_at) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
      setUnread((u) => Math.max(0, u - 1));
      apiAdmin(`/notifications/${n.id}/read`, { method: "POST" }).then(load).catch(() => {});
    }
    if (n.data.url) router.push(n.data.url);
  };

  const markAllRead = async () => {
    setItems((list) => list.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })));
    setUnread(0);
    try { await apiAdmin("/notifications/read-all", { method: "POST" }); } catch { /* ignore */ }
    load();
  };

  const shown = tab === "unread" ? items.filter((n) => !n.read_at) : items;

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="c-icon-btn relative">
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums" style={{ background: "var(--o-danger)", color: "var(--o-surface)" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-hidden border" style={{ background: "var(--o-surface)", borderColor: "var(--o-line)", borderRadius: "var(--o-radius)", boxShadow: "var(--o-shadow-pop)" }}>
          <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
            <span className="text-[15px] font-semibold" style={{ color: "var(--o-text)" }}>Notifications</span>
            {unread > 0 && (
              <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: "var(--o-accent-text)" }}>
                <Check className="h-3.5 w-3.5" />Mark all read
              </button>
            )}
          </div>
          <div role="tablist" aria-label="Show" className="flex gap-1.5 px-4 pb-3">
            {(["unread", "all"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="c-tab !py-1 !text-[13px]">
                {t === "unread" ? `Unread${unread ? ` · ${unread}` : ""}` : "All"}
              </button>
            ))}
          </div>

          <div className="max-h-[26rem] overflow-y-auto border-t" style={{ borderColor: "var(--o-line)" }}>
            {shown.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <Check className="mx-auto mb-2 h-6 w-6" style={{ color: "var(--o-success)" }} aria-hidden="true" />
                <p className="text-[13.5px]" style={{ color: "var(--o-muted)" }}>{tab === "unread" ? "You're all caught up." : "Nothing yet."}</p>
              </div>
            ) : (
              <ul>
                {shown.map((n) => {
                  const Icon = KIND[(n.data.category ?? "sales") as keyof typeof KIND] ?? Bell;
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => openItem(n)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--o-hover)]">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full" style={{ background: n.read_at ? "var(--o-surface-2)" : "var(--o-accent-bg)", color: n.read_at ? "var(--o-muted)" : "var(--o-accent-text)" }}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13.5px] leading-snug" style={{ color: "var(--o-text)", fontWeight: n.read_at ? 500 : 650 }}>{n.data.title}</span>
                          {n.data.body && <span className="mt-0.5 block truncate text-[12.5px]" style={{ color: "var(--o-muted)" }}>{n.data.body}</span>}
                          <span className="mt-1 block text-[11.5px]" style={{ color: "var(--o-faint)" }}>{timeAgo(n.created_at)}</span>
                        </span>
                        {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full" style={{ background: "var(--o-accent)" }} aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link href="/admin/profile#alerts-title" onClick={() => setOpen(false)} className="flex items-center gap-2 border-t px-4 py-2.5 text-[12.5px] hover:bg-[var(--o-hover)]" style={{ borderColor: "var(--o-line)", color: "var(--o-muted)" }}>
            <BellRing className="size-3.5" aria-hidden="true" />Browser alerts and which ones you get
          </Link>
        </div>
      )}

      {/* New alert while you work: a small card in the corner. */}
      {toast && (
        <div role="status" aria-live="polite" onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}
          className="c-toast fixed bottom-5 right-5 z-[70] flex w-[22rem] max-w-[calc(100vw-2.5rem)] items-start gap-3 border p-3.5"
          style={{ background: "var(--o-surface)", borderColor: "var(--o-line)", borderRadius: "var(--o-radius)", boxShadow: "var(--o-shadow-pop)" }}>
          {(() => { const Icon = KIND[(toast.data.category ?? "sales") as keyof typeof KIND] ?? Bell; return (
            <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: "var(--o-accent-bg)", color: "var(--o-accent-text)" }}><Icon className="size-[18px]" aria-hidden="true" /></span>
          ); })()}
          <button type="button" onClick={() => openItem(toast)} className="min-w-0 flex-1 text-left">
            <span className="block text-[14px] font-semibold leading-snug" style={{ color: "var(--o-text)" }}>{toast.data.title}</span>
            {toast.data.body && <span className="mt-0.5 block text-[12.5px] leading-snug" style={{ color: "var(--o-muted)" }}>{toast.data.body}</span>}
            <span className="mt-1.5 inline-block text-[12.5px] font-semibold" style={{ color: "var(--o-accent-text)" }}>Open</span>
          </button>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="c-icon-btn !size-7 shrink-0"><X className="size-4" /></button>
        </div>
      )}
    </div>
  );
}
