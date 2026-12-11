"use client";

import { useEffect, useState } from "react";
import { Loader2, Phone, Save, Check, AlertTriangle } from "lucide-react";
import { apiAdmin } from "@/lib/auth";

/* Settings → Phone line (admin): who answers each line of the Vitorra number,
   opening hours, and whether calls are recorded. The Africa's Talking account
   itself is set in the server's .env (config/telephony.php). */

type S = {
  ready: boolean; number: string | null;
  lines: { line: string; label: string }[];
  routing: Record<string, number[]>;
  hours: { days: number[]; open: string; close: string };
  record: boolean;
  staff: { id: number; name: string; has_phone: boolean }[];
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// The menu wording is what callers hear ("anything else"); here each line gets a name.
const LINE_NAMES: Record<string, string> = { FET: "Fuel Eco Tech (press 1)", VARTA: "Varta batteries (press 2)", GENERAL: "General (press 3, or no choice)" };

export function PhoneLineSettings() {
  const [s, setS] = useState<S | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { apiAdmin<{ data: S }>("/admin/telephony/settings").then((r) => setS(r.data)).catch(() => setMsg("Couldn't load the phone line settings.")); }, []);
  if (!s) return <div className="c-panel p-5 text-[13.5px] text-ink-muted">{msg || <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading phone line…</span>}</div>;

  const toggle = (line: string, id: number) => {
    const cur = s.routing[line] ?? [];
    setS({ ...s, routing: { ...s.routing, [line]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } });
  };
  const save = async () => {
    setSaving(true); setMsg("");
    try {
      const r = await apiAdmin<{ data: S }>("/admin/telephony/settings", { method: "PUT", body: JSON.stringify({ routing: s.routing, hours: s.hours, record: s.record }) });
      setS(r.data); setMsg("Saved.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setSaving(false); }
  };
  const name = (id: number) => s.staff.find((x) => x.id === id);

  return (
    <section className="c-panel" aria-labelledby="phone-line-title">
      <div className="c-panel-head">
        <h2 id="phone-line-title" className="c-panel-title flex items-center gap-2"><Phone className="h-4 w-4" aria-hidden="true" />Phone line</h2>
        <span className="c-chip" data-tone={s.ready ? "ok" : "muted"}>{s.ready ? `Connected · ${s.number}` : "Not connected yet"}</span>
      </div>
      <div className="space-y-6 p-4 sm:p-5">
        {!s.ready && <p className="text-[13px] text-ink-muted">The line goes live once the Africa&apos;s Talking account details are on the server. You can set everything here now.</p>}

        <div>
          <p className="mb-2 text-[13.5px] font-semibold text-ink">Who answers each line</p>
          <p className="mb-3 text-[12.5px] text-ink-muted">Callers press a number; the people ticked ring one after another, in the order ticked. They need a mobile number in their profile.</p>
          <div className="grid gap-3">
            {s.lines.map((l) => (
              <fieldset key={l.line} className="rounded-[14px] border border-line p-3">
                <legend className="px-1 text-[13px] font-semibold text-ink">{LINE_NAMES[l.line] ?? l.label}</legend>
                <ol className="mb-2 space-y-1 text-[13px] text-ink-soft">
                  {(s.routing[l.line] ?? []).map((id, i) => <li key={id}>{i + 1}. {name(id)?.name}{name(id) && !name(id)!.has_phone && <span className="ml-1 text-alert-ink">(no phone)</span>}</li>)}
                  {!(s.routing[l.line] ?? []).length && <li className="text-ink-muted">{l.line === "GENERAL" ? "Nobody yet: callers leave a voicemail" : "Nobody yet: goes to General"}</li>}
                </ol>
                <div className="flex flex-wrap gap-1.5">
                  {s.staff.map((p) => (
                    <button key={p.id} type="button" aria-pressed={(s.routing[l.line] ?? []).includes(p.id)} onClick={() => toggle(l.line, p.id)}
                      className="c-tab !py-1 !text-[12.5px]" aria-label={`${p.name} answers ${LINE_NAMES[l.line] ?? l.label}`}>{p.name.split(" ")[0]}</button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          {s.staff.some((p) => Object.values(s.routing).flat().includes(p.id) && !p.has_phone) && (
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-alert-ink"><AlertTriangle className="h-3.5 w-3.5" />Someone ticked has no mobile number on file, so their phone won&apos;t ring.</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <fieldset>
            <legend className="mb-2 text-[13.5px] font-semibold text-ink">Open on</legend>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => {
                const n = i + 1; const on = s.hours.days.includes(n);
                return <button key={d} type="button" aria-pressed={on} onClick={() => setS({ ...s, hours: { ...s.hours, days: on ? s.hours.days.filter((x) => x !== n) : [...s.hours.days, n].sort() } })} className="c-tab !py-1 !text-[12.5px]">{d}</button>;
              })}
            </div>
          </fieldset>
          <label className="text-[13px] text-ink-muted">Opens<input type="time" value={s.hours.open} onChange={(e) => setS({ ...s, hours: { ...s.hours, open: e.target.value } })} className="c-input mt-1 block" /></label>
          <label className="text-[13px] text-ink-muted">Closes<input type="time" value={s.hours.close} onChange={(e) => setS({ ...s, hours: { ...s.hours, close: e.target.value } })} className="c-input mt-1 block" /></label>
        </div>
        <p className="-mt-3 text-[12.5px] text-ink-muted">Kampala time. Outside these hours callers hear a message and can leave a voicemail.</p>

        <label className="flex items-start gap-3">
          <input type="checkbox" checked={s.record} onChange={(e) => setS({ ...s, record: e.target.checked })} className="mt-1" />
          <span>
            <span className="block text-[13.5px] font-semibold text-ink">Record calls</span>
            <span className="block text-[12.5px] text-ink-muted">Callers first hear &ldquo;This call may be recorded for quality and training&rdquo;, as Uganda&apos;s Data Protection Act expects. Recordings appear in Sales → Calls.</span>
          </span>
        </label>

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={saving} className="c-btn c-btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save phone line</button>
          {msg && <span role="status" className="inline-flex items-center gap-1 text-[13px] text-ink-soft">{msg === "Saved." && <Check className="h-4 w-4 text-ok-ink" />}{msg}</span>}
        </div>
      </div>
    </section>
  );
}
