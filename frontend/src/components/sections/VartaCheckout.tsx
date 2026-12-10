"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Loader2, ShieldCheck, X } from "lucide-react";
import { createVartaOrder, payOrder } from "@/lib/api";
import { getAttribution } from "@/lib/attribution";
import { ONLINE_PAYMENTS_ENABLED } from "@/lib/config";
import { isValidPhone } from "@/lib/phone";

/* ─── Varta checkout ──────────────────────────────────────────────────────────
   Guest checkout for priced Varta batteries. The server re-prices every line
   from the product records (never this figure), creates the order, and the
   customer pays on the Flutterwave page. Collection is ex-works from the
   Kampala office; delivery, if asked for, is quoted and charged separately.  */

type Line = { code: string; ah: number; qty: number; unit: number };
const ugx = (n: number) => `UGX ${n.toLocaleString("en-UG")}`;
const inputCls = "w-full min-h-12 rounded-edge border border-line-strong bg-paper px-4 text-base text-ink";

export function VartaCheckout({ lines: initial, quoteHref, onClose }: { lines: Line[]; quoteHref: string; onClose: () => void }) {
  // Quantities can be changed here, so a one-tap "Buy now" still lets a fleet buy four.
  const [lines, setLines] = useState(initial);
  const total = lines.reduce((sum, l) => sum + l.unit * l.qty, 0);
  const setQty = (i: number, qty: number) => setLines((cur) => cur.map((l, j) => (j === i ? { ...l, qty: Math.min(500, Math.max(1, qty)) } : l)));
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [delivery, setDelivery] = useState<"collect" | "quote">("collect");
  const [address, setAddress] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [serverError, setServerError] = useState("");
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!name.trim()) v.name = "Your name, please.";
    if (!isValidPhone(phone)) v.phone = "A phone number we can call, for example 0772 123456.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.email = "An email for your receipt.";
    if (delivery === "quote" && address.trim().length < 5) v.address = "Where should we deliver?";
    setErrors(v);
    if (Object.keys(v).length) return;

    setStatus("sending");
    setServerError("");
    try {
      const order = await createVartaOrder({
        customer_name: name.trim(),
        customer_email: email.trim(),
        customer_phone: phone.trim(),
        company: company.trim() || undefined,
        lines: lines.map(({ code, ah, qty }) => ({ code, ah, qty })),
        delivery,
        delivery_address: delivery === "quote" ? address.trim() : undefined,
        contact_opt_in: optIn,
        attribution: { ...getAttribution() },
      });
      if (ONLINE_PAYMENTS_ENABLED) {
        const pay = await payOrder(order.reference);
        if (pay.redirect_url) { window.location.assign(pay.redirect_url); return; }
      }
      window.location.assign(`/order/${order.reference}`);
    } catch (err) {
      setStatus("error");
      setServerError(err instanceof Error && err.message ? err.message : "");
    }
  };

  // Rendered on <body> so no parent (the hero card has backdrop-filter) can trap the fixed overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center q-scope" role="dialog" aria-modal="true" aria-labelledby="varta-checkout-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div ref={dialog} className="relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-paper rounded-t-frame sm:rounded-frame p-6 sm:p-8" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="varta-checkout-title" className="font-display text-[1.75rem] leading-tight text-ink">Your batteries</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="size-11 -mr-2 -mt-2 inline-flex items-center justify-center text-ink-muted hover:text-ink"><X className="size-5" /></button>
        </div>

        <ul className="mt-5 border-t border-line">
          {lines.map((l, i) => (
            <li key={`${l.code}|${l.ah}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-3 t-small">
              <span className="text-ink min-w-0 flex-1 basis-44">Varta {l.code} · {l.ah} Ah<span className="block text-ink-muted font-numeric">{ugx(l.unit)} each</span></span>
              <span className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center overflow-hidden rounded-full border border-line-strong" role="group" aria-label={`Quantity of ${l.code}`}>
                  <button type="button" aria-label="One fewer" disabled={l.qty <= 1} onClick={() => setQty(i, l.qty - 1)} className="size-11 text-lg text-ink hover:bg-paper-deep disabled:text-ink-muted">−</button>
                  <span className="w-8 text-center text-ink font-numeric" aria-live="polite">{l.qty}</span>
                  <button type="button" aria-label="One more" onClick={() => setQty(i, l.qty + 1)} className="size-11 text-lg text-ink hover:bg-paper-deep">+</button>
                </span>
                <span className="text-ink font-numeric min-w-24 text-right">{ugx(l.unit * l.qty)}</span>
              </span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-3">
            <span className="text-ink font-medium">Total, VAT included</span>
            <span className="text-ink font-numeric font-medium">{ugx(total)}</span>
          </li>
        </ul>

        <form onSubmit={submit} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Full name" error={errors.name}><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} className={inputCls} /></F>
            <F label="Company (optional)"><input value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" maxLength={120} className={inputCls} /></F>
            <F label="Phone" error={errors.phone}><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" maxLength={30} className={inputCls} /></F>
            <F label="Email (for your receipt)" error={errors.email}><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" maxLength={160} className={inputCls} /></F>
          </div>

          <fieldset>
            <legend className="t-label text-ink-muted mb-2">Collection</legend>
            <div className="grid gap-2">
              {([["collect", "Collect from our office", "Padre Pio House, Plot 32, Lumumba Avenue, Kampala. We import your order and call you when it arrives, usually within 1–2 weeks."], ["quote", "Deliver to me", "We call with a delivery price first. Delivery is charged separately."]] as const).map(([k, t, b]) => (
                <label key={k} className={`cursor-pointer rounded-frame border p-4 ${delivery === k ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper hover:border-ink"}`}>
                  <input type="radio" name="delivery" value={k} checked={delivery === k} onChange={() => setDelivery(k)} className="sr-only" />
                  <span className="block text-ink font-medium">{t}</span>
                  <span className="block t-small text-ink-muted mt-1">{b}</span>
                </label>
              ))}
            </div>
            {delivery === "quote" && (
              <div className="mt-3">
                <F label="Delivery address or landmark" error={errors.address}><input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} className={inputCls} /></F>
              </div>
            )}
          </fieldset>

          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-1 size-5 accent-[var(--color-ink)]" />
            <span className="t-small text-ink-soft">Send me WhatsApp or SMS updates about this order. You can stop them at any time.</span>
          </label>

          {status === "error" && (
            <p role="alert" className="t-small text-alert-ink">
              {serverError || "Something went wrong and nothing was charged. Please try again."}{" "}
              <Link href={quoteHref} className="q-link">Request a quote instead</Link>.
            </p>
          )}

          <button type="submit" disabled={status === "sending"} className="q-btn min-h-12 w-full bg-ink text-paper hover:bg-black inline-flex items-center justify-center gap-2 disabled:opacity-70">
            {status === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {ONLINE_PAYMENTS_ENABLED ? `Pay ${ugx(total)}` : "Place order"}
            {status !== "sending" && <ArrowRight className="size-4" aria-hidden="true" />}
          </button>
          <p className="flex gap-2 t-small text-ink-muted"><ShieldCheck className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />Pay with MTN MoMo, Airtel Money or card, on a secure Flutterwave page.</p>
        </form>
      </div>
    </div>,
    document.body,
  );
}

function F({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="t-label text-ink-muted block mb-2">{label}</span>
      {children}
      {error && <span role="alert" className="block t-small text-alert-ink mt-2">{error}</span>}
    </label>
  );
}
