"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2, Send } from "lucide-react";
import { apiAdmin } from "@/lib/auth";
import { isIOS, isInstalled } from "@/components/admin/PhoneAppPanel";
import { alertsSupported, currentSubscription, disableAlerts, enableAlerts, type AlertSettings } from "@/lib/console-alerts";

/* Profile → Alerts: switch browser alerts on in this browser, pick which
   kinds arrive, send a test. Everything still shows in the console bell. */
export function AlertsPanel() {
  const [settings, setSettings] = useState<AlertSettings | null>(null);
  const [onHere, setOnHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await apiAdmin<{ data: AlertSettings }>("/alerts/settings");
      setSettings(r.data);
      setOnHere(!!(await currentSubscription()));
    } catch { setMsg("Couldn't load your alert settings."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const toggleHere = async () => {
    if (!settings?.public_key) return;
    setBusy(true); setMsg("");
    try {
      if (onHere) { await disableAlerts(); setOnHere(false); setMsg("Alerts are off in this browser."); }
      else { const r = await enableAlerts(settings.public_key); setOnHere(r.ok); setMsg(r.message); }
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  const setKind = async (key: string, on: boolean) => {
    if (!settings) return;
    const prefs = Object.fromEntries(settings.categories.map((c) => [c.key, c.key === key ? on : c.on]));
    setSettings({ ...settings, categories: settings.categories.map((c) => (c.key === key ? { ...c, on } : c)) });
    try { const r = await apiAdmin<{ data: AlertSettings }>("/alerts/prefs", { method: "PUT", body: JSON.stringify({ prefs }) }); setSettings(r.data); }
    catch { setMsg("Couldn't save that change."); void load(); }
  };

  const test = async () => {
    setMsg("");
    try { const r = await apiAdmin<{ message: string }>("/alerts/test", { method: "POST" }); setMsg(r.message); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't send a test."); }
  };

  return (
    <section className="c-panel mt-6" aria-labelledby="alerts-title">
      <div className="c-panel-head">
        <h2 id="alerts-title" className="c-panel-title flex items-center gap-2"><BellRing className="size-4" aria-hidden="true" />Alerts</h2>
      </div>
      <div className="space-y-5 p-4 sm:p-5">
        {!settings ? (
          <p className="flex items-center gap-2 text-[13.5px] text-ink-muted"><Loader2 className="size-4 animate-spin" />Loading…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold text-ink">Browser alerts {onHere ? "are on" : "are off"} in this browser</p>
                <p className="text-[13px] text-ink-muted">
                  {!alertsSupported() ? (isIOS() && !isInstalled() ? "On iPhone, alerts work from the home-screen app: add the console to your home screen first (see above)." : "This browser can't show alerts.") : !settings.available ? "Browser alerts aren't set up on the server yet. Everything still shows in the bell." : "New enquiries, payments, approvals and more pop up even when the console isn't open."}
                </p>
              </div>
              {alertsSupported() && settings.available && (
                <div className="flex gap-2">
                  {onHere && <button type="button" onClick={() => void test()} className="c-btn"><Send className="size-4" aria-hidden="true" />Send a test</button>}
                  <button type="button" onClick={() => void toggleHere()} disabled={busy} className={onHere ? "c-btn" : "c-btn c-btn-primary"}>
                    {busy && <Loader2 className="size-4 animate-spin" />}{onHere ? "Turn off here" : "Turn on alerts"}
                  </button>
                </div>
              )}
            </div>
            {msg && <p className="text-[13px] text-ink-soft" role="status">{msg}</p>}
            <div>
              <p className="mb-2 text-[13px] text-ink-muted">Send me browser alerts for</p>
              <ul className="divide-y divide-line rounded-[14px] border border-line">
                {settings.categories.map((c) => (
                  <li key={c.key} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                    <span className="text-[14px] text-ink-soft">{c.label}</span>
                    <button type="button" role="switch" aria-checked={c.on} aria-label={c.label} onClick={() => void setKind(c.key, !c.on)}
                      className="relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200" style={{ background: c.on ? "var(--o-text)" : "var(--o-line-strong)" }}>
                      <span className="absolute top-0.5 size-5 rounded-full transition-transform duration-200" style={{ left: 2, background: "var(--o-surface)", transform: c.on ? "translateX(20px)" : "translateX(0)" }} />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12.5px] text-ink-muted">You only get alerts for the parts of the console you can open. Everything always shows in the bell.</p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
