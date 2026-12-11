"use client";

import { useCallback, useEffect, useState } from "react";
import { DoorOpen, Loader2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { desk, firstName, time, type Visit } from "@/lib/front-desk";
import { ALERT_COUNTS_EVENT } from "@/components/admin/NotificationBell";

/* Sales → Today: a visitor waiting for me at reception. Shown only while
   someone is waiting; answering tells the reception tablet straight away.  */
export function ReceptionCard() {
  const [list, setList] = useState<Visit[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const me = auth.getUser()?.name ?? "";

  const load = useCallback(() => { desk.mine().then(setList).catch(() => {}); }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 15_000);
    window.addEventListener(ALERT_COUNTS_EVENT, load);
    return () => { clearInterval(id); window.removeEventListener(ALERT_COUNTS_EVENT, load); };
  }, [load]);

  const act = async (v: Visit, what: "coming" | "busy" | "pass" | "met") => {
    setBusy(`${v.id}:${what}`); setError("");
    try {
      if (what === "met") await desk.metByMe(v.id); else await desk.answer(v.id, what);
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't send that. Try again."); }
    finally { setBusy(""); }
  };

  if (!list.length) return null;
  return (
    <div className="mb-5 flex flex-col gap-3">
      {list.map((v) => {
        const mine = v.answered_by === me;
        const spin = (w: string) => busy === `${v.id}:${w}` && <Loader2 className="h-4 w-4 animate-spin" />;
        return (
          <section key={v.id} className="c-panel flex flex-wrap items-center gap-4 p-5" style={{ boxShadow: "0 0 0 2px var(--o-accent), var(--o-shadow)" }} aria-label={`Visitor at reception: ${v.name}`}>
            <span className="grid size-12 shrink-0 place-items-center rounded-full" style={{ background: "var(--o-accent-bg)", color: "var(--o-accent-text)" }}><DoorOpen className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold uppercase tracking-[.06em]" style={{ color: "var(--o-accent-text)" }}>At reception · waiting {v.waited} min{v.status === "coming" || v.status === "busy" ? ` · ${v.status_line}` : ""}</p>
              <p className="mt-1 text-[18px] font-bold text-ink">{v.name}{v.company ? ` · ${v.company}` : ""}</p>
              <p className="text-[14px] text-ink-muted">{v.reason_label}{v.staff ? ` · asked for ${firstName(v.staff)}` : ""}{v.note ? ` · “${v.note}”` : ""} · since {time(v.checked_in_at)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {mine ? (
                <>
                  {v.status === "coming" && <button type="button" className="c-btn" disabled={Boolean(busy)} onClick={() => void act(v, "busy")}>{spin("busy")}Delayed, 10 min</button>}
                  <button type="button" className="c-btn c-btn-primary" disabled={Boolean(busy)} onClick={() => void act(v, "met")}>{spin("met")}I&apos;ve met them</button>
                </>
              ) : (
                <>
                  <button type="button" className="c-btn" disabled={Boolean(busy)} onClick={() => void act(v, "busy")}>{spin("busy")}Busy, 10 min</button>
                  <button type="button" className="c-btn c-btn-ghost" disabled={Boolean(busy)} onClick={() => void act(v, "pass")}>{spin("pass")}Pass it on</button>
                  <button type="button" className="c-btn c-btn-primary" disabled={Boolean(busy)} onClick={() => void act(v, "coming")}>{spin("coming")}I&apos;m coming</button>
                </>
              )}
            </div>
          </section>
        );
      })}
      {error && <p className="text-[13px] font-semibold" role="alert" style={{ color: "var(--o-danger)" }}>{error}</p>}
    </div>
  );
}
