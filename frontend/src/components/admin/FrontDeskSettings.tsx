"use client";

import { useEffect, useState } from "react";
import { Check, DoorOpen, Loader2, Save } from "lucide-react";
import { apiAdmin } from "@/lib/auth";

/* Settings → Front desk (admin): who the reception tablet alerts, in order. */

type S = { first: number[]; backup: number[]; operations: number[]; escalate_minutes: number; staff: { id: number; name: string }[] };
const GROUPS: [keyof Pick<S, "first" | "backup" | "operations">, string, string][] = [
  ["first", "Alerted first", "Sales visitors (FET, batteries, SEAL, coffee, logistics, collections, anything else). All ticked are alerted together."],
  ["backup", "Backup", "Alerted when nobody has answered in time."],
  ["operations", "Operations visits", "Job interviews, suppliers and deliveries. Empty: they go to the first group."],
];

export function FrontDeskSettings() {
  const [s, setS] = useState<S | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { apiAdmin<{ data: S }>("/admin/reception/settings").then((r) => setS(r.data)).catch(() => setMsg("Couldn't load the front desk settings.")); }, []);
  if (!s) return <div className="c-panel p-5 text-[13.5px] text-ink-muted">{msg || <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading front desk…</span>}</div>;

  const toggle = (g: keyof Pick<S, "first" | "backup" | "operations">, id: number) =>
    setS({ ...s, [g]: s[g].includes(id) ? s[g].filter((x) => x !== id) : [...s[g], id] });
  const save = async () => {
    setSaving(true); setMsg("");
    try {
      const r = await apiAdmin<{ data: S }>("/admin/reception/settings", { method: "PUT", body: JSON.stringify({ first: s.first, backup: s.backup, operations: s.operations, escalate_minutes: s.escalate_minutes }) });
      setS(r.data); setMsg("Saved.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setSaving(false); }
  };
  const name = (id: number) => s.staff.find((x) => x.id === id)?.name ?? "";

  return (
    <section className="c-panel" aria-labelledby="front-desk-title">
      <div className="c-panel-head"><h2 id="front-desk-title" className="c-panel-title flex items-center gap-2"><DoorOpen className="h-4 w-4" aria-hidden="true" />Front desk</h2></div>
      <div className="space-y-6 p-4 sm:p-5">
        <p className="text-[13px] text-ink-muted">Who the reception tablet alerts when a visitor checks in. The receptionist&apos;s own account needs only &ldquo;Front desk&rdquo; ticked in Staff.</p>
        {GROUPS.map(([g, title, note]) => (
          <fieldset key={g} className="rounded-[14px] border border-line p-3">
            <legend className="px-1 text-[13px] font-semibold text-ink">{title}</legend>
            <p className="mb-2 text-[12.5px] text-ink-muted">{note}{s[g].length ? ` Now: ${s[g].map(name).join(", ")}.` : " Nobody yet."}</p>
            <div className="flex flex-wrap gap-1.5">
              {s.staff.map((p) => <button key={p.id} type="button" aria-pressed={s[g].includes(p.id)} onClick={() => toggle(g, p.id)} className="c-tab !py-1 !text-[12.5px]" aria-label={`${p.name}: ${title}`}>{p.name}</button>)}
            </div>
          </fieldset>
        ))}
        <label className="flex flex-wrap items-center gap-3 text-[13.5px] text-ink">
          Alert the backup after
          <select className="c-input !w-auto" value={s.escalate_minutes} onChange={(e) => setS({ ...s, escalate_minutes: Number(e.target.value) })}>
            {[2, 3, 4, 5, 7, 10].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
          without an answer
        </label>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={saving} className="c-btn c-btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save front desk</button>
          {msg && <span role="status" className="inline-flex items-center gap-1 text-[13px] text-ink-soft">{msg === "Saved." && <Check className="h-4 w-4 text-ok-ink" />}{msg}</span>}
        </div>
      </div>
    </section>
  );
}
