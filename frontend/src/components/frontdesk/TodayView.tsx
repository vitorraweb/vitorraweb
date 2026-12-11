"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { desk, initials, time, type Booking, type Today } from "@/lib/front-desk";

/** Today: who is at reception and whether Sales has answered; who is booked to come in. Refreshes every 8 s. */
export function TodayView({ onCheckIn, onOpen }: { onCheckIn: (booking?: Booking) => void; onOpen: (id: number) => void }) {
  const [data, setData] = useState<Today | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let on = true;
    const load = () => desk.today().then((d) => { if (on) { setData(d); setError(false); } }).catch(() => on && setError(true));
    void load();
    const id = setInterval(load, 8000);
    return () => { on = false; clearInterval(id); };
  }, []);

  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", hour12: false }));
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const open = data?.here.filter((v) => v.open).length ?? 0;

  return (
    <>
      <div className="fd-head">
        <div>
          <h1>{hello}</h1>
          <p>{data ? `${open} at reception · ${data.seen_today} today · as at ${time(data.as_at)}` : error ? "Can't reach the system. Retrying…" : "Loading…"}</p>
        </div>
        <button type="button" className="fd-btn fd-btn-filled ml-auto" onClick={() => onCheckIn()}><Plus className="h-5 w-5" />Check in a visitor</button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <section className="fd-card" aria-labelledby="here">
          <h2 id="here" className="fd-card-title">At reception now <em>tap a visitor for details</em></h2>
          {!data ? <p className="fd-empty">Loading…</p> : data.here.length === 0 ? (
            <p className="fd-empty">Nobody is waiting. When someone walks in, tap Check in a visitor.</p>
          ) : data.here.map((v) => (
            <button key={v.id} type="button" className="fd-row" onClick={() => onOpen(v.id)}>
              <span className="fd-ini" aria-hidden="true">{initials(v.name)}</span>
              <span className="fd-who"><b>{v.name}{v.company ? ` · ${v.company}` : ""}</b><span>{v.reason_label}{v.staff ? ` · for ${v.staff}` : ""} · checked in {time(v.checked_in_at)}</span></span>
              <span className="fd-pill" data-tone={v.overdue ? "bad" : v.tone}>{v.overdue && v.status === "waiting" ? "No answer yet · walk over" : v.status_line}</span>
              <span className="fd-wait" data-overdue={v.overdue}>{v.open ? `${v.waited} min` : `since ${time(v.met_at ?? v.checked_in_at)}`}</span>
            </button>
          ))}
        </section>

        <section className="fd-card self-start" aria-labelledby="booked">
          <h2 id="booked" className="fd-card-title">Booked for today <em>{data ? `${data.booked.length} ${data.booked.length === 1 ? "visit" : "visits"}` : ""}</em></h2>
          {data && data.booked.length === 0 && <p className="fd-empty">No visits booked for today.</p>}
          {data?.booked.map((b) => (
            <div key={b.id} className="fd-row">
              <span className="fd-who"><b>{time(b.starts_at)} · {b.name}</b><span>{b.reason_label} · {b.with ? `with ${b.with.split(" ")[0]}` : "anyone in Sales"}</span></span>
              <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm" onClick={() => onCheckIn(b)}>Arrived</button>
            </div>
          ))}
        </section>
      </div>

      {data && data.seen_today > 0 && (
        <div className="fd-card mt-5">
          <div className="fd-row" style={{ minHeight: 68 }}>
            <span className="fd-who"><b>Today so far</b><span>{data.seen_today} {data.seen_today === 1 ? "visitor" : "visitors"}{data.average_wait !== null ? ` · average wait ${data.average_wait} min` : ""}{data.left_unseen_today ? ` · ${data.left_unseen_today} left without being seen` : ""}</span></span>
          </div>
        </div>
      )}
    </>
  );
}
