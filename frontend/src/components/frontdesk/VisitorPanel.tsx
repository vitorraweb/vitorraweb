"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { desk, firstName, time, type DeskInfo, type Visit } from "@/lib/front-desk";

/** One visitor: what to tell them, what has happened, and the receptionist's few actions. Refreshes every 5 s. */
export function VisitorPanel({ id, info, onClose, onToast }: { id: number; info: DeskInfo; onClose: () => void; onToast: (m: string) => void }) {
  const [v, setV] = useState<Visit | null>(null);
  const [busy, setBusy] = useState("");
  const [changing, setChanging] = useState(false);
  const [reason, setReason] = useState("");
  const [staffId, setStaffId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [sureLeft, setSureLeft] = useState(false);

  useEffect(() => {
    let on = true;
    const load = () => desk.visit(id).then((x) => on && setV(x)).catch(() => {});
    void load();
    const t = setInterval(load, 5000);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { on = false; clearInterval(t); window.removeEventListener("keydown", onKey); };
  }, [id, onClose]);

  const act = async (action: "met" | "left" | "realert", msg: string) => {
    setBusy(action); setError("");
    try { setV(await desk.act(id, action)); onToast(msg); if (action !== "realert") onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Nothing was saved."); }
    finally { setBusy(""); }
  };
  const saveReason = async () => {
    setBusy("reason"); setError("");
    try { setV(await desk.change(id, { reason, staff_id: staffId })); setChanging(false); onToast("Reason changed. The right people have been told."); }
    catch (e) { setError(e instanceof Error ? e.message : "Nothing was saved."); }
    finally { setBusy(""); }
  };

  const who = v?.answered_by ? firstName(v.answered_by) : v?.staff ? firstName(v.staff) : null;
  const r = info.reasons.find((x) => x.key === reason);

  return (
    <>
      <div className="fd-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="fd-panel" role="dialog" aria-modal="true" aria-label={v ? `Visitor ${v.name}` : "Visitor"}>
        {!v ? <p className="fd-empty flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p> : (
          <>
            <div className="flex items-start gap-3.5 px-6 pb-4 pt-6">
              <div className="min-w-0 flex-1">
                <p className="text-[22px] font-extrabold leading-7">{v.name}</p>
                <p className="mt-0.5 text-[15px]" style={{ color: "var(--o-muted)" }}>{v.company ? `${v.company} · ` : ""}{v.phone}</p>
                <span className="fd-pill mt-2.5" data-tone="gold">{v.reason_label}{v.staff ? ` · for ${v.staff}` : ""} · {v.open ? `waiting ${v.waited} min` : v.outcome_label ?? v.status_line}</span>
              </div>
              <button type="button" className="fd-close" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>

            {v.open && v.say && (
              <div className="fd-say" data-tone={v.status === "coming" ? undefined : "warn"} role="status">
                <small>Tell the visitor</small><p>{v.say}</p>
              </div>
            )}

            {changing ? (
              <div className="px-6 pb-4">
                <p className="fd-label">New reason</p>
                <div className="fd-chips">
                  {info.reasons.map((x) => <button key={x.key} type="button" className="fd-chip" aria-pressed={reason === x.key} onClick={() => setReason(x.key)}>{x.label}</button>)}
                </div>
                {r?.team === "person" && (
                  <div className="mt-4"><p className="fd-label">Meeting with</p>
                    <div className="fd-chips">{info.staff.map((s) => <button key={s.id} type="button" className="fd-chip" aria-pressed={staffId === s.id} onClick={() => setStaffId(s.id)}>{s.name}</button>)}</div>
                  </div>
                )}
              </div>
            ) : (
              <ol className="fd-tl overflow-y-auto" aria-label="What has happened">
                {(v.events ?? []).map((e, i) => <li key={i}><time>{time(e.at)}</time>{e.text}</li>)}
              </ol>
            )}

            {error && <p className="fd-err px-6" role="alert">{error}</p>}
            {v.open && (
              <div className="mt-auto flex flex-col gap-2.5 border-t px-6 pb-5 pt-4" style={{ borderColor: "var(--o-line)" }}>
                {changing ? (
                  <>
                    <button type="button" className="fd-btn fd-btn-filled w-full" disabled={!r || (r.team === "person" && !staffId) || busy === "reason"} onClick={() => void saveReason()}>Change and tell them</button>
                    <button type="button" className="fd-btn fd-btn-text fd-btn-sm self-center" onClick={() => setChanging(false)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="fd-btn fd-btn-filled w-full" disabled={Boolean(busy)} onClick={() => void act("met", "Visit closed. Thank you.")}>
                      {busy === "met" && <Loader2 className="h-5 w-5 animate-spin" />}{who ? `${who} has met them` : "Someone has met them"}
                    </button>
                    <div className="flex gap-2.5">
                      <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm flex-1" disabled={Boolean(busy)} onClick={() => void act("realert", "Alerted again.")}>Alert again</button>
                      <button type="button" className="fd-btn fd-btn-tonal fd-btn-sm flex-1" onClick={() => { setReason(v.reason); setStaffId(v.staff_id); setChanging(true); }}>Change reason</button>
                    </div>
                    <button type="button" className="fd-btn fd-btn-bad fd-btn-sm self-center" disabled={Boolean(busy)} onClick={() => (sureLeft ? void act("left", "Marked as left. The team has been told to call them back.") : setSureLeft(true))}>{sureLeft ? "Tap again: they left without being seen" : "Left without being seen"}</button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </aside>
    </>
  );
}
