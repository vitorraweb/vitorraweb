"use client";

import { apiAdmin } from "@/lib/auth";

/* ─── Face ID sign-in (WebAuthn passkeys) in the browser ─────────────────────
   The server sends options as JSON with base64url strings; the browser wants
   ArrayBuffers, and its answer goes back as base64url JSON. Backend:
   AuthController::passkey*, PasskeyController, Services/Auth/Passkeys.     */

const HINT = "vitorra_faceid";

const toBuf = (s: string): ArrayBuffer => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out.buffer;
};
const toB64 = (buf: ArrayBuffer | null | undefined): string | undefined => {
  if (!buf) return undefined;
  let s = "";
  new Uint8Array(buf).forEach((c) => { s += String.fromCharCode(c); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Whether this device can do Face ID / fingerprint sign-in at all. */
export async function faceIdAvailable(): Promise<boolean> {
  try {
    return typeof window !== "undefined" && !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

/** Remembered on this device after set-up, so the sign-in page leads with Face ID. */
export const faceIdHint = {
  get: () => { try { return localStorage.getItem(HINT) === "1"; } catch { return false; } },
  set: (on: boolean) => { try { if (on) localStorage.setItem(HINT, "1"); else localStorage.removeItem(HINT); } catch { /* private mode */ } },
};

/** What the device is called in the list ("iPhone", "iPad", "Android phone"…). */
export function deviceName(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows computer";
  return "This device";
}

type CreateOpts = {
  challenge: string; rp: { id: string; name: string }; user: { id: string; name: string; displayName: string };
  pubKeyCredParams: { type: "public-key"; alg: number }[]; timeout?: number; excludeCredentials?: { type: "public-key"; id: string }[];
  authenticatorSelection?: AuthenticatorSelectionCriteria; attestation?: AttestationConveyancePreference;
};
type GetOpts = { challenge: string; rpId: string; timeout?: number; userVerification?: UserVerificationRequirement; allowCredentials?: { type: "public-key"; id: string }[] };

const friendly = (e: unknown, fallback: string) => {
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError") return "Face ID was cancelled or timed out.";
  if (name === "InvalidStateError") return "Face ID is already set up on this device.";
  return e instanceof Error && e.message ? e.message : fallback;
};

/** Profile: set up Face ID on this device (after the password). */
export async function setUpFaceId(password: string, code?: string): Promise<{ id: number; name: string }> {
  const { data } = await apiAdmin<{ data: { ticket: string; options: CreateOpts } }>("/auth/passkeys/options", { method: "POST", body: JSON.stringify({ password, code: code || undefined }) });
  const o = data.options;
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({ publicKey: {
      ...o, challenge: toBuf(o.challenge), user: { ...o.user, id: toBuf(o.user.id) },
      excludeCredentials: (o.excludeCredentials ?? []).map((c) => ({ ...c, id: toBuf(c.id) })),
    } })) as PublicKeyCredential | null;
  } catch (e) { throw new Error(friendly(e, "Face ID could not be set up.")); }
  if (!cred) throw new Error("Face ID could not be set up.");
  const r = cred.response as AuthenticatorAttestationResponse;
  const credential = {
    id: cred.id, rawId: toB64(cred.rawId), type: cred.type,
    response: { clientDataJSON: toB64(r.clientDataJSON), attestationObject: toB64(r.attestationObject), transports: r.getTransports?.() ?? [] },
  };
  const res = await apiAdmin<{ data: { id: number; name: string } }>("/auth/passkeys", { method: "POST", body: JSON.stringify({ ticket: data.ticket, credential, name: deviceName() }) });
  faceIdHint.set(true);
  return res.data;
}

export type SignedIn = { token: string; expires_at: string | null; user: { id: number; name: string; email: string; role: string; permissions?: string[] } };

/** Sign-in page: Face ID instead of password and code. */
export async function signInWithFaceId(): Promise<SignedIn> {
  const { data } = await apiAdmin<{ data: { ticket: string; options: GetOpts } }>("/auth/passkey/options", { method: "POST", body: "{}" });
  const o = data.options;
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.get({ publicKey: {
      ...o, challenge: toBuf(o.challenge), allowCredentials: (o.allowCredentials ?? []).map((c) => ({ ...c, id: toBuf(c.id) })),
    } })) as PublicKeyCredential | null;
  } catch (e) { throw new Error(friendly(e, "Face ID sign-in did not work.")); }
  if (!cred) throw new Error("Face ID sign-in did not work.");
  const r = cred.response as AuthenticatorAssertionResponse;
  const credential = {
    id: cred.id, rawId: toB64(cred.rawId), type: cred.type,
    response: { clientDataJSON: toB64(r.clientDataJSON), authenticatorData: toB64(r.authenticatorData), signature: toB64(r.signature), userHandle: toB64(r.userHandle) },
  };
  const res = await apiAdmin<{ data: SignedIn }>("/auth/passkey/login", { method: "POST", body: JSON.stringify({ ticket: data.ticket, credential, scope: "admin" }) });
  return res.data;
}

export type FaceIdDevice = { id: number; name: string; created_at: string | null; last_used_at: string | null };
export const faceIdDevices = {
  list: () => apiAdmin<{ data: FaceIdDevice[] }>("/auth/passkeys").then((r) => r.data),
  remove: (id: number) => apiAdmin(`/auth/passkeys/${id}`, { method: "DELETE" }),
};
