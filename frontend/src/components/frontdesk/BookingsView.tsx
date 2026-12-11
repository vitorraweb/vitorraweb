"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MessageCircle, Plus, X } from "lucide-react";
import { desk, kampalaDay, time, whatsappConfirm, type Booking } from "@/lib/front-desk";

/* The week ahead (Monday to Saturday), hour by hour. Tap a booking for
   Arrived, a WhatsApp confirmation, or Cancel.                             */

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
const mondayOf = (d: Date) => { const x = new Date(`${kampalaDay(d)}T12:00:00`); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const kampalaHour = (iso: string) => Number(new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", hour12: false }));

export function BookingsView({ onBook, onArrived, onToast }: { onBook: () => void; onArrived: (b: Booking) => void; onToast: (m: string) => void }) {
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [list, setList] = useState<Booking[] | null>(null);
  const [open, setOpen] = useState<Booking | null>(null);
  const [sure, setSure] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    let on = true;
    setList(null);
    const load = () => desk.bookings(ymd(monday)).then((r) => on && setList(r.data)).catch(() => on && setList([]));
    void load();
    const t = setInterval(load, 30_000);
    return () => { on = false; clearInterval(t); };
  }, [monday, n]);

  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(monday, i)), [monday]);
  const today = kampalaDay(new Date());
  const active = (list ?? []).filter((b) => b.status !== "cancelled");
  const sat = days[5]!;
  const title = `${monday.getDate()} ${monday.toLocaleString("en-GB", { month: "short" })} – ${sat.getDate()} ${sat.toLocaleString("en-GB", { month: "short" })}`;

  const cancel = async (b: Booking) => {
    try { await desk.cancel(b.id); onToast(`Cancelled: ${b.name}.`); setOpen(null); setSure(false); setN((x) => x + 1); }
    catch (e) { onToast(e instanceof Error ? e.message : "Nothing was saved."); }
  };

  return (
    <>
      <div className="fd-head">
        <div><h1>{title}</h1><p>{list ? `${active.length} ${active.length === 1 ? "visit" : "visits"} booked` : "Loading…"}</p></div>
        <div className="ml-auto flex flex-wrap items-center gap-2.5">
          <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm" onClick={() => setMonday((m) => addDays(m, -7))} aria-label="Previous week"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm" onClick={() => setMonday(mondayOf(new Date()))}>This week</button>
          <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm" onClick={() => setMonday((m) => addDays(m, 7))} aria-label="Next week"><ChevronRight className="h-5 w-5" /></button>
          <button type="button" className="fd-btn fd-btn-filled ml-1.5" onClick={onBook}><Plus className="h-5 w-5" />Book a visit</button>
        </div>
      </div>

      <div className="fd-card overflow-x-auto">
        <div className="fd-week" role="table" aria-label="Bookings this week">
          <div className="h" />
          {days.map((d) => (
            <div key={ymd(d)} className="h" data-today={ymd(d) === today} role="columnheader">
              {d.toLocaleString("en-GB", { weekday: "short" })}<small>{d.getDate()} {d.toLocaleString("en-GB", { month: "short" })}</small>
            </div>
          ))}
          {HOURS.map((h) => (
            <div key={h} className="contents" role="row">
              <div className="t">{String(h).padStart(2, "0")}:00</div>
              {days.map((d) => (
                <div key={ymd(d)} className="c" role="cell">
                  {active.filter((b) => kampalaDay(new Date(b.starts_at)) === ymd(d) && kampalaHour(b.starts_at) === h).map((b) => (
                    <button key={b.id} type="button" className="fd-ev" data-status={b.status} onClick={() => { setOpen(b); setSure(false); }}>
                      <b>{time(b.starts_at)} {b.reason_label}</b>{b.name}{b.with ? ` · ${b.with.split(" ")[0]}` : ""}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {open && (
        <>
          <div className="fd-scrim" onClick={() => setOpen(null)} aria-hidden="true" />
          <aside className="fd-panel" role="dialog" aria-modal="true" aria-label={`Booking for ${open.name}`}>
            <div className="flex items-start gap-3.5 px-6 pb-4 pt-6">
              <div className="min-w-0 flex-1">
                <p className="text-[22px] font-extrabold leading-7">{open.name}</p>
                <p className="mt-0.5 text-[15px]" style={{ color: "var(--o-muted)" }}>{open.company ? `${open.company} · ` : ""}{open.phone}</p>
                <span className="fd-pill mt-2.5" data-tone={open.status === "arrived" ? "ok" : "gold"}>{open.status === "arrived" ? "Arrived" : "Booked"}</span>
              </div>
              <button type="button" className="fd-close" onClick={() => setOpen(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <dl className="grid grid-cols-[110px_1fr] gap-y-3 px-6 text-[15px]">
              <dt style={{ color: "var(--o-muted)" }}>When</dt><dd className="font-semibold">{new Date(open.starts_at).toLocaleString("en-GB", { timeZone: "Africa/Kampala", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</dd>
              <dt style={{ color: "var(--o-muted)" }}>For</dt><dd>{open.reason_label}</dd>
              <dt style={{ color: "var(--o-muted)" }}>With</dt><dd>{open.with ?? "Anyone in Sales"}</dd>
              {open.note && <><dt style={{ color: "var(--o-muted)" }}>Note</dt><dd>{open.note}</dd></>}
            </dl>
            {open.status === "booked" && (
              <div className="mt-auto flex flex-col gap-2.5 border-t px-6 pb-5 pt-4" style={{ borderColor: "var(--o-line)" }}>
                {kampalaDay(new Date(open.starts_at)) === today
                  ? <button type="button" className="fd-btn fd-btn-filled w-full" onClick={() => { const b = open; setOpen(null); onArrived(b); }}>They have arrived</button>
                  : null}
                <a href={whatsappConfirm(open)} target="_blank" rel="noopener noreferrer" className="fd-btn fd-btn-tonal fd-btn-sm w-full"><MessageCircle className="h-4 w-4" />Send WhatsApp confirmation</a>
                <button type="button" className="fd-btn fd-btn-bad fd-btn-sm self-center" onClick={() => (sure ? void cancel(open) : setSure(true))}>{sure ? "Tap again to cancel the booking" : "Cancel booking"}</button>
              </div>
            )}
          </aside>
        </>
      )}
    </>
  );
}
