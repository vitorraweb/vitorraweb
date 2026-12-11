import { apiAdmin } from "@/lib/auth";

/* ─── Browser alerts for the console (Web Push) ───────────────────────────────
   Switch alerts on or off in this browser. The service worker (public/
   console-sw.js) shows them; the server (AlertController) keeps one
   subscription per browser and sends only the kinds a person wants.        */

export type AlertSettings = {
  public_key: string | null;
  available: boolean;
  browsers: number;
  categories: { key: string; label: string; on: boolean }[];
};

export const alertsSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = (base64: string) => {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

async function registration() {
  return navigator.serviceWorker.register("/console-sw.js", { scope: "/admin/" });
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!alertsSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/admin/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Ask permission, subscribe this browser and tell the server. Returns a message for the person. */
export async function enableAlerts(publicKey: string): Promise<{ ok: boolean; message: string }> {
  if (!alertsSupported()) return { ok: false, message: "This browser can't show alerts. Try Chrome, Edge, Firefox or Safari." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, message: "Alerts are blocked for this site. Allow notifications for vitorra.org in the browser's site settings, then try again." };
  }
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  const json = sub.toJSON();
  await apiAdmin("/alerts/subscribe", { method: "POST", body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }) });
  return { ok: true, message: "Alerts are on in this browser." };
}

export async function disableAlerts(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try { await apiAdmin("/alerts/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) }); } catch { /* still unsubscribe locally */ }
  await sub.unsubscribe();
}
