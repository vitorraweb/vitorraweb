"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogOut } from "lucide-react";
import { apiAdmin, auth } from "@/lib/auth";
import { desk, type Booking, type DeskInfo, type Visit } from "@/lib/front-desk";
import { TodayView } from "./TodayView";
import { CheckInFlow } from "./CheckInFlow";
import { VisitorPanel } from "./VisitorPanel";
import { BookingsView } from "./BookingsView";
import { BookVisitFlow } from "./BookVisitFlow";
import { VisitorsBook } from "./VisitorsBook";

/* ─── The reception tablet ────────────────────────────────────────────────────
   Three places (Today, Bookings, Visitors book), one main job: check a visitor
   in and hand them to the right person. Both tablets refresh on their own.
   After 10 minutes untouched the screen covers visitors' names.             */

type Tab = "today" | "bookings" | "book";
const TABS: [Tab, string][] = [["today", "Today"], ["bookings", "Bookings"], ["book", "Visitors book"]];
const IDLE_MS = 10 * 60_000;

export function FrontDeskApp() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = (TABS.some(([k]) => k === params.get("tab")) ? params.get("tab") : "today") as Tab;
  const [info, setInfo] = useState<DeskInfo | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [checkIn, setCheckIn] = useState<{ booking?: Booking } | null>(null);
  const [booking, setBooking] = useState(false);
  const [openVisit, setOpenVisit] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [locked, setLocked] = useState(false);
  const [menu, setMenu] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const user = auth.getUser();

  useEffect(() => { desk.info().then(setInfo).catch(() => setToast("Couldn't load the front desk. Check the internet connection.")); }, []);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(id); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4000); return () => clearTimeout(t); }, [toast]);

  // Privacy: cover names when the tablet is left alone.
  useEffect(() => {
    const wake = () => { if (idle.current) clearTimeout(idle.current); idle.current = setTimeout(() => setLocked(true), IDLE_MS); };
    wake();
    const events = ["pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => { events.forEach((e) => window.removeEventListener(e, wake)); if (idle.current) clearTimeout(idle.current); };
  }, []);

  // Keep the screen on while it stands on the desk (where the browser allows it).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const ask = async () => { try { lock = await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null; } catch { /* not allowed: fine */ } };
    void ask();
    const onVis = () => { if (document.visibilityState === "visible") void ask(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); void lock?.release().catch(() => {}); };
  }, []);

  const go = (t: Tab) => router.replace(t === "today" ? "/admin/front-desk" : `/admin/front-desk?tab=${t}`);
  const done = useCallback((msg: string, visit?: Visit) => {
    setCheckIn(null); setBooking(false); setToast(msg); setRefresh((r) => r + 1);
    if (visit) setOpenVisit(visit.id);
  }, []);
  const signOut = async () => {
    try { await apiAdmin("/auth/logout", { method: "POST" }); } catch { /* */ }
    auth.clear();
    router.push("/admin/login");
  };

  const clock = now.toLocaleString("en-GB", { timeZone: "Africa/Kampala", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(",", " ·");

  return (
    <div className="fd">
      <header className="fd-bar">
        <div className="fd-mark"><i aria-hidden="true">V</i>VITORRA <span>Front desk</span></div>
        <nav className="fd-nav" aria-label="Front desk">
          {TABS.map(([k, label]) => <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>{label}</button>)}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-[15px] font-semibold" style={{ color: "var(--o-muted)" }}>
          <span className="hidden md:inline tabular-nums">{clock}</span>
          <div className="relative">
            <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="Account" className="fd-ini" style={{ background: "var(--o-accent-bg)", color: "var(--o-accent-text)", border: 0 }}>
              {(user?.name ?? "FD").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
            </button>
            {menu && (
              <div className="fd-card absolute right-0 top-full z-30 mt-2 w-56 p-2" role="menu">
                <p className="px-3 py-2 text-[14px]" style={{ color: "var(--o-muted)" }}>{user?.name}</p>
                <button type="button" role="menuitem" onClick={() => void signOut()} className="fd-btn fd-btn-tonal fd-btn-sm w-full"><LogOut className="h-4 w-4" />Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="fd-page">
        {tab === "today" && <TodayView key={refresh} onCheckIn={(b) => setCheckIn({ booking: b })} onOpen={setOpenVisit} />}
        {tab === "bookings" && <BookingsView key={refresh} onBook={() => setBooking(true)} onArrived={(b) => setCheckIn({ booking: b })} onToast={setToast} />}
        {tab === "book" && <VisitorsBook onOpen={setOpenVisit} />}
      </main>

      {checkIn && info && <CheckInFlow info={info} booking={checkIn.booking} onClose={() => setCheckIn(null)} onDone={(v) => done(`${v.name} is checked in. ${v.status_line === "Waiting for an answer" ? "The team has been told." : ""}`, v)} />}
      {booking && info && <BookVisitFlow info={info} onClose={() => setBooking(false)} onDone={(b) => done(`Booked: ${b.name}.`)} />}
      {openVisit !== null && info && <VisitorPanel id={openVisit} info={info} onClose={() => { setOpenVisit(null); setRefresh((r) => r + 1); }} onToast={setToast} />}

      {toast && <div className="fd-toast" role="status">{toast}</div>}
      {locked && (
        <button type="button" className="fd-lock" onClick={() => setLocked(false)} aria-label="Tap to continue">
          <span>
            <span className="fd-mark justify-center"><i aria-hidden="true">V</i>VITORRA</span>
            <span className="mt-6 block text-[28px] font-extrabold">Front desk</span>
            <span className="mt-2 block text-[17px]" style={{ color: "var(--o-muted)" }}>Tap anywhere to continue</span>
          </span>
        </button>
      )}
    </div>
  );
}
