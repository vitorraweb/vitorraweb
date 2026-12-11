"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, PhoneIncoming, PhoneOutgoing, PhoneMissed, Voicemail, Check, Search, Info } from "lucide-react";
import { apiAdmin } from "@/lib/auth";
import { PageHeader, Empty } from "@/components/admin/admin-ui";
import { CallButton } from "@/components/crm/CallButton";

/* ─── Sales → Calls ───────────────────────────────────────────────────────────
   Every call through the Vitorra number (Africa's Talking): who, which line,
   who answered, how long, the recording when kept. "To call back" is the
   list of missed calls and voicemails nobody has returned yet.            */

type Call = {
  id: number; direction: "inbound" | "outbound"; status: string; line: string | null; number: string;
  name: string | null; email: string | null; by: string | null; duration: number; recording_url: string | null;
  started_at: string | null; called_back: boolean; enquiry_id: number | null;
};
type Res = { data: Call[]; to_call_back: number; line: { ready: boolean; number: string | null } };

const TABS: [string, string][] = [["callback", "To call back"], ["all", "All calls"], ["missed", "Missed"], ["inbound", "Incoming"], ["outbound", "Outgoing"]];
const LINES: Record<string, string> = { FET: "Fuel Eco Tech", VARTA: "Batteries", GENERAL: "General" };
const STATUS: Record<string, [string, string]> = {
  answered: ["Answered", "ok"], missed: ["Missed", "alert"], voicemail: ["Voicemail", "gold"], no_answer: ["No answer", "muted"], ringing: ["Ringing", "blue"], failed: ["Failed", "alert"],
};
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kampala", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const mins = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}` : s ? `${s} s` : "—");

export default function CallsPage() {
  const [show, setShow] = useState("callback");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams({ show });
      if (q.trim()) p.set("q", q.trim());
      setRes(await apiAdmin<Res>(`/admin/calls?${p}`));
    } catch { setRes(null); }
    finally { setLoading(false); }
  }, [show, q]);
  useEffect(() => { const t = setTimeout(() => void load(), q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  const done = async (c: Call) => {
    await apiAdmin(`/admin/calls/${c.id}/done`, { method: "POST" }).catch(() => {});
    void load();
  };

  return (
    <div>
      <PageHeader title="Calls" subtitle={res?.line.number ? `Calls through the Vitorra number, ${res.line.number}.` : "Calls through the Vitorra number."} />

      {res && !res.line.ready && (
        <div className="c-panel mb-5 flex items-start gap-3 p-4 text-[13.5px] text-ink-soft">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <p>The Vitorra phone line isn&apos;t connected yet. Once the Africa&apos;s Talking account and number are set up, every call appears here, missed calls land in <b>To call back</b>, and the Call buttons ring through the Vitorra number. Until then they call from your own phone.</p>
        </div>
      )}

      <div className="c-toolbar">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Show">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => { setLoading(true); setShow(k); }} className="c-tab !py-1.5 !text-[13.5px]">
              {label}{k === "callback" && (res?.to_call_back ?? 0) > 0 && <span className="ml-1.5 tabular-nums">· {res?.to_call_back}</span>}
            </button>
          ))}
        </div>
        <label className="relative ml-auto min-w-[14rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search calls</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number…" className="c-input w-full !pl-9" />
        </label>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>
      ) : !res || res.data.length === 0 ? (
        <Empty label={show === "callback" ? "Nobody is waiting for a call-back." : q ? `No call matches “${q}”.` : "No calls yet."} />
      ) : (
        <div className="c-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="c-table">
              <thead><tr><th>When</th><th>Who</th><th>Line</th><th>Status</th><th>Answered / made by</th><th className="!text-right">Length</th><th>Recording</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {res.data.map((c) => {
                  const [label, tone] = STATUS[c.status] ?? [c.status, "muted"];
                  const Icon = c.direction === "outbound" ? PhoneOutgoing : c.status === "voicemail" ? Voicemail : c.status === "missed" ? PhoneMissed : PhoneIncoming;
                  return (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap text-ink-muted"><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4" aria-label={c.direction === "outbound" ? "Outgoing" : "Incoming"} />{when(c.started_at)}</span></td>
                      <td>
                        <span className="block font-medium text-ink">{c.name ?? c.number}</span>
                        <span className="block text-[12.5px] text-ink-muted">{c.name ? c.number : "Not a known customer yet"}{c.enquiry_id && <> · <Link href="/admin/enquiries" className="underline">enquiry</Link></>}</span>
                      </td>
                      <td className="text-ink-muted">{c.line ? LINES[c.line] ?? c.line : "—"}</td>
                      <td><span className="c-chip" data-tone={tone}>{label}</span>{c.called_back && <span className="ml-1.5 text-[12px] text-ok-ink">called back</span>}</td>
                      <td className="text-ink-muted">{c.by ?? "—"}</td>
                      <td className="text-right tabular-nums text-ink-muted">{mins(c.duration)}</td>
                      <td>{c.recording_url ? <audio controls preload="none" src={c.recording_url} className="h-8 w-48" aria-label={`Recording of the call with ${c.name ?? c.number}`} /> : <span className="text-ink-muted">—</span>}</td>
                      <td className="whitespace-nowrap text-right">
                        <span className="inline-flex items-center gap-1">
                          <CallButton phone={c.number} name={c.name ?? c.number} label="Call back" className="c-btn !h-8" />
                          {["missed", "voicemail"].includes(c.status) && !c.called_back && (
                            <button type="button" onClick={() => void done(c)} className="c-btn c-btn-ghost !h-8" title="Mark as called back: dealt with another way (WhatsApp, own phone…)" aria-label={`Mark ${c.name ?? c.number} as called back`}><Check className="h-4 w-4" />Done</button>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
