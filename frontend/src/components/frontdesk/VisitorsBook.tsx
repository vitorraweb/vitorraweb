"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { desk, dayTime, firstName, type Visit } from "@/lib/front-desk";

/** Every visit: who, why, who saw them, how long they waited, the outcome. On the tablet and in Sales → Visits. */
export function VisitorsBook({ onOpen, heading = true }: { onOpen?: (id: number) => void; heading?: boolean }) {
  const [period, setPeriod] = useState("week");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ data: Visit[]; total: number; average_wait: number | null } | null>(null);

  useEffect(() => {
    let on = true;
    const t = setTimeout(() => desk.visitorsBook(period, q.trim()).then((r) => on && setRes(r)).catch(() => on && setRes({ data: [], total: 0, average_wait: null })), q ? 250 : 0);
    return () => { on = false; clearTimeout(t); };
  }, [period, q]);

  const when = { today: "Today", week: "This week", month: "This month" }[period];

  return (
    <>
      {heading && (
        <div className="fd-head"><div><h1>Visitors book</h1><p>{res ? `${when} · ${res.total} ${res.total === 1 ? "visitor" : "visitors"}${res.average_wait !== null ? ` · average wait ${res.average_wait} min` : ""}` : "Loading…"}</p></div></div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="fd-chips" role="group" aria-label="Period">
          {[["today", "Today"], ["week", "This week"], ["month", "This month"]].map(([k, l]) => <button key={k} type="button" className="fd-chip" aria-pressed={period === k} onClick={() => setPeriod(k!)}>{l}</button>)}
        </div>
        <label className="relative ml-auto w-full sm:w-[340px]">
          <span className="sr-only">Search visitors</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--o-muted)" }} aria-hidden="true" />
          <input type="search" className="fd-input !h-11 !text-[16px]" style={{ paddingLeft: 42, background: "var(--o-surface)" }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company or number" />
        </label>
      </div>
      <div className="fd-card overflow-x-auto">
        {!res ? <p className="fd-empty">Loading…</p> : res.data.length === 0 ? <p className="fd-empty">{q ? `Nobody matches “${q}”.` : "No visitors in this period yet."}</p> : (
          <table className="fd-table">
            <thead><tr><th>Arrived</th><th>Visitor</th><th>Reason</th><th>Seen by</th><th className="!text-right">Waited</th><th>Outcome</th></tr></thead>
            <tbody>
              {res.data.map((v) => (
                <tr key={v.id} onClick={onOpen ? () => onOpen(v.id) : undefined} style={onOpen ? { cursor: "pointer" } : undefined}>
                  <td className="whitespace-nowrap">{dayTime(v.checked_in_at)}</td>
                  <td><b>{onOpen ? <button type="button" className="text-left hover:underline" onClick={(e) => { e.stopPropagation(); onOpen(v.id); }}>{v.name}</button> : v.name}</b>{v.company ? ` · ${v.company}` : ""}</td>
                  <td>{v.reason_label}</td>
                  <td>{v.met_by ? firstName(v.met_by) : v.status === "left" ? "Nobody" : v.answered_by ? firstName(v.answered_by) : "—"}</td>
                  <td className="text-right tabular-nums">{v.waited} min</td>
                  <td><span className="fd-pill" data-tone={v.status === "left" ? "bad" : v.status === "met" ? "ok" : undefined}>{v.outcome_label ?? (v.open ? "Waiting" : v.status_line)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
