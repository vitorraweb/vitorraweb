import { capture } from "@/lib/posthog";
import { trackMeta } from "@/lib/meta-pixel";
/* ─── Google Ads tag ──────────────────────────────────────────────────────────
   Marketing pays for Google Ads, and Google can only optimise (and report) on
   what the site tells it: which visits became an enquiry, a call, a
   reservation. This module is that report.

   ── Consent Mode v2 ─────────────────────────────────────────────────────────
   The tag loads for every public visitor, but starts with every storage type
   DENIED. Until the visitor presses "Accept all" Google receives cookieless,
   identifier-redacted pings only (`ads_data_redaction`), which it uses for
   modelled conversions; no advertising cookie is set. Accepting upgrades the
   same page in place; declining keeps it denied. See components/GoogleTag.tsx.

   ── Conversion labels ───────────────────────────────────────────────────────
   Each conversion action created in Google Ads (Goals → Conversions) has a
   label. Set them on Vercel; an action with no label is simply not reported,
   so the site works before Marketing has created them all.
   NEXT_PUBLIC_* values must be read literally to be inlined at build time.
   ─────────────────────────────────────────────────────────────────────────── */

/** The site's Google tag id. Empty disables the tag entirely (e.g. local dev). */
/* Only a real tag ID (AW-…) is accepted. In November 2026 production had the
   Ads *account number* (461-144-6086) in NEXT_PUBLIC_GOOGLE_ADS_ID: Google
   answers that with an empty tag, so no visit or conversion reached Ads.
   Anything that isn't AW-digits now falls back to Vitorra's tag. */
const DEFAULT_ADS_ID = "AW-18227983736";
const configuredAdsId = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim();
export const GOOGLE_ADS_ID =
  configuredAdsId && /^AW-\d+$/.test(configuredAdsId)
    ? configuredAdsId
    : process.env.NODE_ENV === "production" ? DEFAULT_ADS_ID : "";

export type ConversionKind = "enquiry" | "contact" | "reserve" | "newsletter" | "call" | "pack" | "website" | "purchase";

/** The same moments as PostHog events — the console's "Leads from the website" counts the first three. */
const POSTHOG_EVENTS: Record<ConversionKind, string> = {
  enquiry: "enquiry_submitted", contact: "contact_submitted", reserve: "reservation_submitted",
  newsletter: "newsletter_subscribed", call: "call_clicked", pack: "buyers_pack_requested",
  website: "website_preview_requested",
  // A payment the gateway confirmed: the sale itself, the event ads should optimise for.
  purchase: "purchase_completed",
};

const LABELS: Record<ConversionKind, string | undefined> = {
  enquiry: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_ENQUIRY,
  contact: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_CONTACT,
  reserve: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_RESERVE,
  newsletter: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_NEWSLETTER,
  call: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_CALL,
  // A Buyer's Pack request is a lead with contact details, so it counts as an enquiry for Ads.
  pack: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_PACK ?? process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_ENQUIRY,
  // A website preview request (Vitorra Digital) gets its own action, so its cost per lead is not mixed with FET.
  website: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_WEBSITE ?? process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_ENQUIRY,
  // "Purchase" action in Google Ads (Goals → Conversions). Unset = not reported to Ads; PostHog and Meta still get it.
  purchase: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_PURCHASE,
};

/** Routes that are staff tools or unattended screens, never ad landing pages. */
const PRIVATE_PREFIXES = ["/admin", "/staff", "/display", "/scan", "/teams"];

export function isTrackedPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return !PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

type Gtag = (...args: unknown[]) => void;

function gtag(): Gtag | null {
  if (typeof window === "undefined" || !GOOGLE_ADS_ID) return null;
  const w = window as unknown as { gtag?: Gtag };
  return typeof w.gtag === "function" ? w.gtag : null;
}

/** Consent Mode payload for a choice: everything granted, or everything denied. */
export function consentState(granted: boolean) {
  const v = granted ? "granted" : "denied";
  return { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v };
}

/** Apply the visitor's banner choice to a tag that is already running. */
export function applyConsent(granted: boolean): void {
  const g = gtag();
  if (!g) return;
  g("consent", "update", consentState(granted));
  g("set", "ads_data_redaction", !granted);
}

export interface ConversionDetails {
  /** In major units (shillings, dollars). */
  value?: number;
  currency?: string;
  /** Stops Google counting the same lead twice (e.g. a double-submitted form). */
  transactionId?: string;
  /** Enhanced conversions: Google hashes these in the browser, and only uses them with consent. */
  email?: string;
  phone?: string;
  /** Product line for the ad platforms ("FET", "WEB"); never personal data. */
  category?: string;
  /** How a call conversion was made: "whatsapp" or "phone". */
  method?: string;
}

/* The same moments for Meta (Facebook / Instagram ads), see lib/meta-pixel.ts.
   Form leads are "Lead"; a call or WhatsApp tap is "Contact". */
const META_EVENTS: Record<ConversionKind, { event: string; custom?: boolean }> = {
  enquiry: { event: "Lead" }, contact: { event: "Lead" }, reserve: { event: "Lead" },
  pack: { event: "Lead" }, website: { event: "Lead" },
  newsletter: { event: "NewsletterSignup", custom: true }, call: { event: "Contact" },
  purchase: { event: "Purchase" },
};

const SENT_KEY = "vitorra_conversions_sent";

/** True the first time a transaction id is seen in this visit; false on a repeat.
    A repeated submission returns the same lead id, so it is reported once. */
function firstTime(transactionId: string | undefined): boolean {
  if (!transactionId) return true;
  try {
    const sent: string[] = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "[]");
    if (sent.includes(transactionId)) return false;
    sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent.slice(-49), transactionId]));
  } catch {
    /* storage blocked: report anyway; Google still de-duplicates on transaction_id */
  }
  return true;
}

/** A short, stable, non-reversible tag for a value (FNV-1a), used to give a
    newsletter sign-up the same transaction id each time the same address joins. */
export function shortHash(value: string): string {
  let h = 0x811c9dc5;
  for (const ch of value.trim().toLowerCase()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Report that a visit just produced something worth paying for. Never throws
 * and never delays the form: a blocked tag or a missing label is a no-op.
 */
export function trackConversion(kind: ConversionKind, details: ConversionDetails = {}): void {
  if (!firstTime(details.transactionId)) return;
  // Product analytics (PostHog) gets the same moment, without any personal data.
  capture(POSTHOG_EVENTS[kind], {
    ...(details.value != null ? { value: details.value, currency: details.currency ?? "UGX" } : {}),
    ...(details.category ? { category: details.category } : {}),
    ...(details.method ? { method: details.method } : {}),
  });
  // Meta Pixel: only runs after cookie consent, and only when an ID is set.
  const meta = META_EVENTS[kind];
  trackMeta(meta.event, {
    content_name: POSTHOG_EVENTS[kind],
    ...(details.category ? { content_category: details.category } : {}),
    ...(details.value != null ? { value: details.value, currency: details.currency ?? "UGX" } : {}),
  }, details.transactionId, meta.custom);
  try {
    const label = LABELS[kind];
    const g = gtag();
    if (!g || !label) return;

    if (details.email || details.phone) {
      g("set", "user_data", {
        ...(details.email ? { email: details.email.trim().toLowerCase() } : {}),
        ...(details.phone ? { phone_number: details.phone.replace(/[^\d+]/g, "") } : {}),
      });
    }

    g("event", "conversion", {
      send_to: `${GOOGLE_ADS_ID}/${label}`,
      ...(details.value != null ? { value: details.value, currency: details.currency ?? "UGX" } : {}),
      ...(details.transactionId ? { transaction_id: details.transactionId } : {}),
    });
  } catch {
    /* reporting must never break a submission */
  }
}
