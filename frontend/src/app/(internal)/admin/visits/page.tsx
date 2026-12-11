"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/admin-ui";
import { VisitorsBook } from "@/components/frontdesk/VisitorsBook";
import { desk, kampalaDay, type Booking } from "@/lib/front-desk";

/* Sales → Visits: visits booked at the front desk this week, and the visitors book. */
export default function VisitsPage() {
  const [booked, setBooked] = useState<Booking[] | null>(null);
  useEffect(() => {
    desk.bookings(kampalaDay(new Date())).then((r) => setBooked(r.data.filter((b) => b.status === "booked"))).catch(() => setBooked([]));
  }, []);
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kampala", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      <PageHeader title="Visits" subtitle="Who is booked to come in, and everyone who came to the office." />
      <section className="c-panel mb-6" aria-labelledby="booked-title">
        <div className="c-panel-head"><h2 id="booked-title" className="c-panel-title">Booked visits · next 7 days</h2></div>
        {booked === null ? <p className="px-4 py-4 text-[13.5px] text-ink-muted">Loading…</p> : booked.length === 0 ? (
          <p className="px-4 py-4 text-[13.5px] text-ink-muted">No visits booked. The front desk books them when a customer phones or messages.</p>
        ) : (
          <ul className="divide-y divide-line">
            {booked.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[14px]">
                <span className="w-40 font-semibold text-ink tabular-nums">{when(b.starts_at)}</span>
                <span className="min-w-0 flex-1 text-ink">{b.name}{b.company ? ` · ${b.company}` : ""}<span className="text-ink-muted"> · {b.reason_label}{b.note ? ` · ${b.note}` : ""}</span></span>
                <span className="text-ink-muted">{b.with ?? "Anyone in Sales"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <h2 className="mb-3 text-[16px] font-semibold text-ink">Visitors book</h2>
      <VisitorsBook heading={false} />
    </div>
  );
}
