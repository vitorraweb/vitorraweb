"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { ArrowRight, Check, Loader2, Minus, Plus, ShieldCheck } from "lucide-react";
import { payOrder, reserveFet } from "@/lib/api";
import { getAttribution } from "@/lib/attribution";
import { FET_GUARANTEE_ENABLED, FET_GUARANTEE_TEXT, ONLINE_PAYMENTS_ENABLED } from "@/lib/config";
import { CONTACT_PHONE } from "@/lib/constants";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { isValidPhone } from "@/lib/phone";
import { FET_TIERS, TIER_CODE, engineSpanLabel, formatUgx, type FetTier } from "@/lib/fet-pricing";
import { FetStockBadge } from "@/components/sections/FetStockBadge";
import type { FetAvailability } from "@/lib/fet-availability";

/* ─── Buy FET online ──────────────────────────────────────────────────────────
   One page, three steps, the way Starlink sells: choose the vehicle and see one
   installed price, book the fitting day, then pay a refundable deposit (or the
   full price) by mobile money or card. Nothing is invented here: prices come
   from lib/fet-pricing (the printed catalogue), the deposit from the backend
   (config/payments.php, via /fet/availability), stock from the stock book.
   The order goes through the existing /orders/reserve endpoint, so it lands in
   the console like every reservation, plus a lead tagged with its channel.   */

const OFFICE = "Vitorra office, Kampala";
const WHATSAPP = `https://wa.me/${CONTACT_PHONE.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Vitorra, I have a question before I buy Fuel Eco Tech: ")}`;

/** The next `n` fitting days: Monday to Saturday, from tomorrow. */
function fittingDays(n: number): Date[] {
  const out: Date[] = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  while (out.length < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) out.push(new Date(d));
  }
  return out;
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const longFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

type Errors = Partial<Record<"tier" | "date" | "address" | "name" | "phone" | "email", string>>;

export function FetBuy({ availability }: { availability: FetAvailability | null }) {
  const params = useSearchParams();
  const router = useRouter();
  const initial = FET_TIERS.find((t) => t.id === params.get("tier")) ?? null;

  const [tier, setTier] = useState<FetTier | null>(initial);
  const [vehicle, setVehicle] = useState("");
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState<string>("");
  const [place, setPlace] = useState<"office" | "site">("office");
  const [address, setAddress] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [optIn, setOptIn] = useState(false);
  // A shared referral link (?ref=<order reference>) fills the field in for the friend.
  const [referredBy, setReferredBy] = useState(() => (params.get("ref") ?? "").replace(/[^A-Za-z0-9 -]/g, "").slice(0, 40));
  const depositPerUnit = ONLINE_PAYMENTS_ENABLED ? availability?.deposit_ugx ?? 0 : 0;
  const offeredMonths = depositPerUnit > 0 ? availability?.pay_in_parts_months ?? 0 : 0;
  const [payment, setPayment] = useState<"deposit" | "parts" | "full">(depositPerUnit > 0 ? "deposit" : "full");
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");

  const days = useMemo(() => fittingDays(12), []);
  const total = tier ? tier.priceUgx * qty : 0;
  const deposit = depositPerUnit > 0 ? Math.min(depositPerUnit * qty, total) : 0;
  // Pay in parts is for one or two vehicles (planning/12 §2); fleets go through Sales.
  const months = qty <= 2 ? offeredMonths : 0;
  // "Parts" with no parts on offer (3+ vehicles) falls back to deposit + balance, never to full payment.
  const useDeposit = (payment === "deposit" || payment === "parts") && deposit > 0 && deposit < total;
  const monthly = months > 0 ? Math.ceil((total - deposit) / months) : 0;
  const dueNow = useDeposit ? deposit : total;

  const validate = (): Errors => {
    const e: Errors = {};
    if (!tier) e.tier = "Choose your vehicle type.";
    if (!date) e.date = "Pick a fitting day.";
    if (place === "site" && address.trim().length < 5) e.address = "Tell us where in Kampala to fit it.";
    if (!name.trim()) e.name = "Your name, please.";
    if (!isValidPhone(phone)) e.phone = "A phone number we can call, for example 0772 123456.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "An email for your receipt.";
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = document.querySelector<HTMLElement>(`[data-field="${Object.keys(e)[0]}"]`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!tier) return;
    setStatus("sending");
    try {
      const { order } = await reserveFet({
        tier: tier.id,
        quantity: qty,
        currency: "UGX",
        customer_name: name.trim(),
        customer_email: email.trim(),
        customer_phone: phone.trim(),
        pay_online: ONLINE_PAYMENTS_ENABLED,
        payment_option: !useDeposit ? "full" : payment === "parts" && months > 0 ? "parts" : "deposit",
        preferred_installation_date: date,
        installation_location: place === "office" ? OFFICE : `Customer site: ${address.trim()}`,
        vehicle: vehicle.trim() || undefined,
        contact_opt_in: optIn,
        referred_by: referredBy.trim() || undefined,
        attribution: { ...getAttribution() },
      });
      if (ONLINE_PAYMENTS_ENABLED) {
        const pay = await payOrder(order.reference);
        if (pay.redirect_url) {
          window.location.assign(pay.redirect_url);
          return;
        }
      }
      router.push(`/order/${order.reference}`);
    } catch {
      setStatus("error");
    }
  };

  const step = (n: number, title: string, done: boolean) => (
    <div className="flex items-baseline gap-4 mb-6">
      <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-numeric ${done ? "bg-ink text-paper border-ink" : "border-line-strong text-ink"}`}>
        {done ? <Check className="size-4" aria-hidden="true" /> : n}
      </span>
      <h2 className="font-display text-[1.625rem] leading-tight text-ink">{title}</h2>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 pb-28 lg:pb-0">
      <div className="lg:col-span-7 space-y-14">
        {/* 1 · Vehicle */}
        <section aria-labelledby="buy-vehicle" data-field="tier">
          <div id="buy-vehicle">{step(1, "Your vehicle", !!tier)}</div>
          <div role="radiogroup" aria-label="Vehicle type" className="grid gap-3 sm:grid-cols-2">
            {FET_TIERS.map((t) => {
              const on = tier?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => { setTier(t); setErrors((x) => ({ ...x, tier: undefined })); }}
                  className={`text-left rounded-frame border p-5 transition-colors ${on ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper hover:border-ink"}`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-[1.25rem] leading-tight text-ink">{t.label}</span>
                    <span className={`mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border ${on ? "bg-ink border-ink" : "border-line-strong"}`}>
                      {on && <Check className="size-3 text-paper" aria-hidden="true" />}
                    </span>
                  </span>
                  <span className="block t-small text-ink-muted mt-1">{t.examples} · {engineSpanLabel(TIER_CODE[t.id])}</span>
                  <span className="block mt-4 font-numeric text-ink text-lg">{formatUgx(t.priceUgx)}</span>
                  <span className="block t-small text-ink-muted">Installed · {t.model}</span>
                  <FetStockBadge stock={availability?.models[TIER_CODE[t.id]]} className="mt-3" />
                </button>
              );
            })}
          </div>
          {errors.tier && <p role="alert" className="t-small text-alert-ink mt-3">{errors.tier}</p>}
          <label className="block mt-6">
            <span className="t-label text-ink-muted block mb-2">Make and model (optional)</span>
            <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} maxLength={200} placeholder="For example Toyota Hiace 2.7 petrol"
              className="w-full min-h-12 border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-ink-muted" />
          </label>
          <p className="t-small text-ink-muted mt-2">Not sure which fits? <Link href="/products/fuel-eco-tech/catalogue" className="q-link">See the full fitting list</Link> or <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="q-link">ask us on WhatsApp</a>.</p>
        </section>

        {/* 2 · Fitting */}
        <section aria-labelledby="buy-fitting">
          <div id="buy-fitting">{step(2, "Book your fitting", !!date)}</div>
          <div data-field="date">
            <p className="t-label text-ink-muted mb-3">Day (Monday to Saturday)</p>
            <div role="radiogroup" aria-label="Fitting day" className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {days.map((d) => {
                const v = iso(d), on = v === date;
                return (
                  <button key={v} type="button" role="radio" aria-checked={on}
                    onClick={() => { setDate(v); setErrors((x) => ({ ...x, date: undefined })); }}
                    className={`min-h-12 rounded-frame border px-2 text-sm font-numeric ${on ? "bg-ink text-paper border-ink" : "border-line bg-paper text-ink hover:border-ink"}`}>
                    {dayFmt.format(d)}
                  </button>
                );
              })}
            </div>
            {errors.date && <p role="alert" className="t-small text-alert-ink mt-3">{errors.date}</p>}
          </div>
          <fieldset className="mt-8">
            <legend className="t-label text-ink-muted mb-3">Where</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["office", "At our Kampala office", "Bring the vehicle on your booked day. We call first to confirm the time."], ["site", "At your premises in Kampala", "For fleets and busy owners. We confirm the time by phone."]] as const).map(([k, t, b]) => (
                <label key={k} className={`cursor-pointer rounded-frame border p-4 ${place === k ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper hover:border-ink"}`}>
                  <input type="radio" name="place" value={k} checked={place === k} onChange={() => setPlace(k)} className="sr-only" />
                  <span className="block text-ink font-medium">{t}</span>
                  <span className="block t-small text-ink-muted mt-1">{b}</span>
                </label>
              ))}
            </div>
            {place === "site" && (
              <label className="block mt-4" data-field="address">
                <span className="t-label text-ink-muted block mb-2">Address or landmark</span>
                <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} placeholder="For example Plot 12, Ntinda Road"
                  className="w-full min-h-12 border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-ink-muted" />
                {errors.address && <span role="alert" className="block t-small text-alert-ink mt-2">{errors.address}</span>}
              </label>
            )}
          </fieldset>
        </section>

        {/* 3 · Pay */}
        <section aria-labelledby="buy-pay">
          <div id="buy-pay">{step(3, "Your details and payment", false)}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" field="name" error={errors.name}>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} className={inputCls} />
            </Field>
            <Field label="Phone" field="phone" error={errors.phone}>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" maxLength={30} className={inputCls} />
            </Field>
            <Field label="Email (for your receipt)" field="email" error={errors.email} className="sm:col-span-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" maxLength={160} className={inputCls} />
            </Field>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 border-y border-line py-4">
            <span className="text-ink">Number of vehicles</span>
            <span className="inline-flex items-center overflow-hidden rounded-full border border-ink" role="group" aria-label="Number of vehicles">
              <button type="button" aria-label="One fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} className="size-11 inline-flex items-center justify-center text-ink hover:bg-paper-deep"><Minus className="size-4" /></button>
              <span className="w-10 text-center font-numeric text-ink" aria-live="polite">{qty}</span>
              <button type="button" aria-label="One more" onClick={() => setQty((q) => Math.min(50, q + 1))} className="size-11 inline-flex items-center justify-center text-ink hover:bg-paper-deep"><Plus className="size-4" /></button>
            </span>
          </div>

          {deposit > 0 && deposit < total && (
            <fieldset className="mt-6">
              <legend className="t-label text-ink-muted mb-3">How would you like to pay?</legend>
              <div className={`grid gap-3 ${months > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                {([
                  ["deposit", `Deposit: ${formatUgx(deposit)} now`, `Balance of ${formatUgx(total - deposit)} on fitting day. Refundable until fitting.`],
                  ...(months > 0 ? [["parts", `Instalments: ${formatUgx(deposit)} now`, `Then ${months} monthly instalments of about ${formatUgx(monthly)}, from a month after fitting. No extra charge. The device stays ours until the last instalment.`] as const] : []),
                  ["full", `Pay in full: ${formatUgx(total)}`, "Nothing more to pay on the day."],
                ] as const).map(([k, t, b]) => (
                  <label key={k} className={`cursor-pointer rounded-frame border p-4 ${payment === k || (k === "deposit" && payment === "parts" && months === 0) ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper hover:border-ink"}`}>
                    <input type="radio" name="payment" value={k} checked={payment === k || (k === "deposit" && payment === "parts" && months === 0)} onChange={() => setPayment(k)} className="sr-only" />
                    <span className="block text-ink font-medium font-numeric">{t}</span>
                    <span className="block t-small text-ink-muted mt-1">{b}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {offeredMonths > 0 && qty > 2 && (
            <p className="t-small text-ink-muted mt-3">Instalments are for one or two vehicles. For a fleet, <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="q-link">ask Sales about a fleet plan</a>.</p>
          )}

          <label className="block mt-6">
            <span className="t-label text-ink-muted block mb-2">Referred by someone? (optional)</span>
            <input value={referredBy} onChange={(e) => setReferredBy(e.target.value)} maxLength={120} placeholder="Their name or phone number" className={inputCls} />
            <span className="block t-small text-ink-muted mt-2">You get UGX 100,000 off at fitting, and they get UGX 100,000 credit once your device is fitted and paid.</span>
          </label>

          <label className="mt-6 flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-1 size-5 accent-[var(--color-ink)]" />
            <span className="t-small text-ink-soft">Send me WhatsApp or SMS reminders about this order and my fitting. You can stop them at any time.</span>
          </label>
          <div className="lg:hidden"><Assurances /></div>
        </section>
      </div>

      {/* Summary: sticky beside the steps on a laptop */}
      <aside className="hidden lg:block lg:col-span-5">
        <div className="sticky top-32 rounded-[28px] bg-paper p-7 shadow-[0_1px_2px_rgba(18,18,18,0.04),0_12px_40px_rgba(18,18,18,0.08)]">
          <Summary tier={tier} qty={qty} date={date} place={place === "office" ? OFFICE : address || "Your premises"} total={total} useDeposit={useDeposit} dueNow={dueNow} balanceLabel={payment === "parts" && months > 0 ? `Then ${months} monthly instalments` : "Balance at fitting"} />
          <PayButton status={status} dueNow={dueNow} onClick={submit} className="mt-6 w-full" />
          <Assurances />
        </div>
      </aside>

      {/* Phone: a bar with the amount and the button, always in reach */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper q-scope" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="q-container py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="t-small text-ink-muted">{useDeposit ? "Deposit today" : "Total"}</p>
            <p className="font-numeric text-ink text-lg leading-tight">{tier ? formatUgx(dueNow) : "Choose a vehicle"}</p>
          </div>
          <PayButton status={status} dueNow={dueNow} onClick={submit} compact />
        </div>
      </div>

      {status === "error" && (
        <p role="alert" className="lg:col-span-12 t-body text-alert-ink">
          Something went wrong and nothing was charged. Please try again, or call or WhatsApp us and we will book it for you.
        </p>
      )}
    </div>
  );
}

const inputCls = "w-full min-h-12 rounded-edge border border-line-strong bg-paper px-4 text-base text-ink";

function Field({ label, field, error, className, children }: { label: string; field: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className ?? ""}`} data-field={field}>
      <span className="t-label text-ink-muted block mb-2">{label}</span>
      {children}
      {error && <span role="alert" className="block t-small text-alert-ink mt-2">{error}</span>}
    </label>
  );
}

function Summary({ tier, qty, date, place, total, useDeposit, dueNow, balanceLabel }: { tier: FetTier | null; qty: number; date: string; place: string; total: number; useDeposit: boolean; dueNow: number; balanceLabel: string }) {
  return (
    <div>
      <p className="t-label text-ink-muted">Your order</p>
      {tier ? (
        <>
          <p className="font-display text-[1.5rem] leading-tight text-ink mt-3">{tier.model}</p>
          <p className="t-small text-ink-muted">{tier.label}{qty > 1 ? ` · ${qty} vehicles` : ""}</p>
        </>
      ) : (
        <p className="t-body text-ink-soft mt-3">Choose your vehicle to see the price.</p>
      )}
      <dl className="mt-6 space-y-3 t-small">
        <div className="flex justify-between gap-4"><dt className="text-ink-muted">Fitting</dt><dd className="text-ink text-right">{date ? longFmt.format(new Date(`${date}T12:00:00`)) : "Not booked yet"}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-ink-muted">Where</dt><dd className="text-ink text-right">{place}</dd></div>
        <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-ink-muted">Price, installed</dt><dd className="text-ink font-numeric">{tier ? formatUgx(total) : "—"}</dd></div>
        {useDeposit && <div className="flex justify-between gap-4"><dt className="text-ink-muted">{balanceLabel}</dt><dd className="text-ink font-numeric">{formatUgx(total - dueNow)}</dd></div>}
        <div className="flex justify-between gap-4 border-t border-line-strong pt-3 text-base"><dt className="text-ink">{useDeposit ? "Pay today (deposit)" : "Pay today"}</dt><dd className="text-ink font-numeric font-medium">{tier ? formatUgx(dueNow) : "—"}</dd></div>
      </dl>
    </div>
  );
}

function PayButton({ status, dueNow, onClick, compact, className }: { status: string; dueNow: number; onClick: () => void; compact?: boolean; className?: string }) {
  const label = !ONLINE_PAYMENTS_ENABLED ? "Book my fitting" : compact ? "Pay now" : dueNow ? `Pay ${formatUgx(dueNow)}` : "Continue to payment";
  return (
    <button type="button" onClick={onClick} disabled={status === "sending"}
      className={`q-btn min-h-12 bg-ink text-paper hover:bg-black shrink-0 inline-flex items-center justify-center gap-2 disabled:opacity-70 ${className ?? ""}`}>
      {status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {label}
      {status !== "sending" && <ArrowRight className="size-4" aria-hidden="true" />}
    </button>
  );
}

function Assurances() {
  return (
    <ul className="mt-6 space-y-2 t-small text-ink-soft">
      {FET_GUARANTEE_ENABLED && <li className="flex gap-2 font-medium text-ink"><ShieldCheck className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />{FET_GUARANTEE_TEXT}</li>}
      <li className="flex gap-2"><ShieldCheck className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />Pay with MTN MoMo, Airtel Money or card, on a secure Flutterwave page.</li>
      <li className="flex gap-2"><Check className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />The deposit is refundable until your device is fitted.</li>
      <li className="flex gap-2"><Check className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />Our team calls to confirm the time of your fitting.</li>
      <li className="flex gap-2 pt-2"><WhatsAppIcon className="size-4 mt-0.5 shrink-0" /><a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="q-link">Questions? WhatsApp us before you pay</a></li>
    </ul>
  );
}
