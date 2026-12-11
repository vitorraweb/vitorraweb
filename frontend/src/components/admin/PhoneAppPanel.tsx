"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, ScanFace, Share, Smartphone, Trash2 } from "lucide-react";
import { faceIdAvailable, faceIdDevices, faceIdHint, setUpFaceId, type FaceIdDevice } from "@/lib/passkeys";

/* Profile → Vitorra on your phone: install the console on the home screen,
   then sign in with Face ID and get alerts on the lock screen. Lists every
   device that can sign in with Face ID, each removable (a lost phone).    */

export const isIOS = () => typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
export const isInstalled = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Kampala", day: "numeric", month: "short", year: "numeric" }) : "never");

export function PhoneAppPanel() {
  const [devices, setDevices] = useState<FaceIdDevice[] | null>(null);
  const [can, setCan] = useState(false);
  const [here, setHere] = useState(false); // Face ID already set up on this device
  const [env, setEnv] = useState<{ ios: boolean; installed: boolean }>({ ios: false, installed: false });
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sure, setSure] = useState<number | null>(null);

  const load = useCallback(() => { faceIdDevices.list().then(setDevices).catch(() => setDevices([])); }, []);
  useEffect(() => {
    load();
    setEnv({ ios: isIOS(), installed: isInstalled() });
    void faceIdAvailable().then(setCan);
    setHere(faceIdHint.get());
  }, [load]);

  const setUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg("");
    try {
      const d = await setUpFaceId(password, code);
      setPassword(""); setCode(""); setNeedCode(false); setAsking(false); setHere(true);
      setMsg(`Face ID is on for ${d.name}. Next time, sign in with one look.`);
      load();
    } catch (err) {
      const m = err instanceof Error ? err.message : "Face ID could not be set up.";
      if (/6-digit code|authentication code/i.test(m)) setNeedCode(true);
      setMsg(m);
    }
    finally { setBusy(false); }
  };
  const remove = async (d: FaceIdDevice) => {
    if (sure !== d.id) { setSure(d.id); return; }
    try { await faceIdDevices.remove(d.id); setMsg(`${d.name} can no longer sign in with Face ID.`); setSure(null); load(); if (devices?.length === 1) { faceIdHint.set(false); setHere(false); } }
    catch (err) { setMsg(err instanceof Error ? err.message : "Couldn't remove it."); }
  };

  const steps = env.ios && !env.installed;

  return (
    <section className="c-panel mt-6" aria-labelledby="phone-app-title">
      <div className="c-panel-head">
        <h2 id="phone-app-title" className="c-panel-title flex items-center gap-2"><Smartphone className="size-4" aria-hidden="true" />Vitorra on your phone</h2>
        {env.installed && <span className="c-chip" data-tone="ok">Installed</span>}
      </div>
      <div className="space-y-5 p-4 sm:p-5">
        {steps ? (
          <div>
            <p className="text-[14.5px] font-semibold text-ink">Add the console to your home screen</p>
            <p className="mt-1 text-[13px] text-ink-muted">On iPhone, alerts on the lock screen and Face ID sign-in work from the home-screen app (iOS 16.4 or newer).</p>
            <ol className="mt-3 space-y-2 text-[14px] text-ink-soft">
              <li>1. In Safari, tap <Share className="inline size-4 align-[-2px]" aria-label="Share" /> <b className="text-ink">Share</b> at the bottom of the screen.</li>
              <li>2. Tap <b className="text-ink">Add to Home Screen</b>, then <b className="text-ink">Add</b>.</li>
              <li>3. Open <b className="text-ink">Vitorra</b> from your home screen and sign in once.</li>
              <li>4. Come back here to turn on Face ID and alerts.</li>
            </ol>
          </div>
        ) : !env.installed ? (
          <p className="text-[13px] text-ink-muted">On your phone, open vitorra.org/admin and add it to the home screen (iPhone: Safari → Share → Add to Home Screen; Android: Chrome → Install app). It then opens like an app, signs in with Face ID and shows alerts on the lock screen.</p>
        ) : null}

        <div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 sm:flex-1">
              <p className="flex items-center gap-2 text-[14.5px] font-semibold text-ink"><ScanFace className="size-4" aria-hidden="true" />Sign in with Face ID</p>
              <p className="text-[13px] text-ink-muted">{can ? "Instead of your password and code, one look at your phone. The key stays on your phone." : "This device has no Face ID or fingerprint sign-in. Set it up from your phone."}</p>
            </div>
            {can && !asking && (here ? (
              <div className="flex items-center gap-2">
                <span className="c-chip" data-tone="ok"><Check className="size-3.5" />On for this device</span>
                <button type="button" className="c-btn c-btn-ghost" onClick={() => { setAsking(true); setMsg(""); }}>Set up again</button>
              </div>
            ) : (
              <button type="button" className="c-btn c-btn-primary w-full sm:w-auto" onClick={() => { setAsking(true); setMsg(""); }}><ScanFace className="size-4" />Use Face ID on this device</button>
            ))}
          </div>
          {asking && (
            <form onSubmit={setUp} className="mt-3 flex flex-wrap items-end gap-2">
              <label className="min-w-[14rem] flex-1 text-[13px] text-ink-muted">Your password, to confirm it&apos;s you
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="c-input mt-1 w-full" autoFocus required />
              </label>
              {needCode && (
                <label className="w-[10rem] text-[13px] text-ink-muted">6-digit code
                  <input type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} className="c-input mt-1 w-full tracking-[0.2em]" autoFocus />
                </label>
              )}
              <button type="submit" disabled={busy || !password || (needCode && !code)} className="c-btn c-btn-primary">{busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Continue</button>
              <button type="button" className="c-btn c-btn-ghost" onClick={() => { setAsking(false); setPassword(""); }}>Cancel</button>
            </form>
          )}
          {msg && <p className="mt-3 text-[13px] text-ink-soft" role="status">{msg}</p>}
        </div>

        {devices && devices.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] text-ink-muted">Devices that can sign in with Face ID</p>
            <ul className="divide-y divide-line rounded-[14px] border border-line">
              {devices.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1 text-[14px] text-ink">{d.name}<span className="block text-[12.5px] text-ink-muted">Set up {when(d.created_at)} · last used {when(d.last_used_at)}</span></span>
                  <button type="button" className="c-btn c-btn-ghost" onClick={() => void remove(d)} style={{ color: "var(--o-danger)" }} aria-label={`Remove Face ID from ${d.name}`}>
                    <Trash2 className="size-4" />{sure === d.id ? "Tap again to remove" : "Remove"}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12.5px] text-ink-muted">Lost a phone? Remove it here. A password reset by an admin also removes every device.</p>
          </div>
        )}
      </div>
    </section>
  );
}
