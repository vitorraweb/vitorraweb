"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { VehicleIcon } from "@/components/ui/VehicleIcon";
import { VartaCheckout } from "@/components/sections/VartaCheckout";
import { FET_TIERS, TIER_CODE, SAVINGS, formatUgx } from "@/lib/fet-pricing";
import { FET_GUARANTEE_ENABLED } from "@/lib/config";
import { VARTA_MODELS } from "@/lib/varta-range";
import { VARTA_SERIES } from "@/lib/varta-content";
import type { FetAvailability } from "@/lib/fet-availability";

/* ─── The hero's shop counter ─────────────────────────────────────────────────
   Selling starts on the first screen. Two tabs, one per product people can pay
   for online. Fuel Eco Tech asks for the vehicle and answers with the fitted
   price, today's deposit, stock and a Buy button carrying the choice (?tier=).
   Battery asks for the size printed on the old battery (Ah) and answers with
   the priced Varta model and a Buy button that opens checkout right here.
   Tapping swaps the answer at once: people tap through every option.        */

const keyOf = (m: { code: string; ah: number }) => `${m.code}|${m.ah}`;
/* The models with EADL's firm prices: preferred when several share one size. */
const POPULAR = ["A14", "B31", "C30", "E24", "E44", "LFS60", "LFS75", "J3"];

/* Everyday-car sizes for the hero: one Blue Dynamic per Ah (a popular model
   first, else the cheapest). Other types and case sizes live in the finder. */
function heroBatteries(prices: Record<string, number>) {
  const byAh = new Map<number, (typeof VARTA_MODELS)[number]>();
  for (const m of VARTA_MODELS) {
    if (m.series !== "blue" || !prices[keyOf(m)]) continue;
    const cur = byAh.get(m.ah);
    const better = !cur || (POPULAR.includes(m.code) && !POPULAR.includes(cur.code)) || (POPULAR.includes(m.code) === POPULAR.includes(cur.code) && prices[keyOf(m)] < prices[keyOf(cur)]);
    if (better) byAh.set(m.ah, m);
  }
  return [...byAh.values()].sort((a, b) => a.ah - b.ah);
}

export function HeroChooser({ availability, vartaPrices = {} }: { availability: FetAvailability | null; vartaPrices?: Record<string, number> }) {
  const batteries = heroBatteries(vartaPrices);
  const [tab, setTab] = useState<"fet" | "battery">("fet");

  return (
    <div className="rounded-[28px] bg-paper p-5 sm:p-7 shadow-[0_1px_2px_rgba(18,18,18,0.04),0_12px_40px_rgba(18,18,18,0.08)]">
      {batteries.length > 0 && (
        <div role="tablist" aria-label="What are you buying?" className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-paper-deep p-1">
          {([["fet", "Save fuel"], ["battery", "Car battery"]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-11 rounded-full text-[0.9375rem] font-semibold transition-[background-color,color,box-shadow] duration-150 ${tab === id ? "bg-paper text-ink shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-ink-soft hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === "fet" || batteries.length === 0 ? <FetPanel availability={availability} /> : <BatteryPanel batteries={batteries} prices={vartaPrices} />}
    </div>
  );
}

/* Typical monthly fuel spend per vehicle type, as quick picks for the saving
   estimate. They are only starting points the visitor taps; nothing is claimed
   about their vehicle. */
const SPEND: Record<(typeof FET_TIERS)[number]["id"], number[]> = {
  car: [300_000, 600_000, 1_000_000],
  suv: [600_000, 1_000_000, 2_000_000],
  lighttruck: [1_500_000, 3_000_000, 5_000_000],
  heavytruck: [4_000_000, 8_000_000, 12_000_000],
};
const short = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : `${n / 1000}k`);

function FetPanel({ availability }: { availability: FetAvailability | null }) {
  const [id, setId] = useState<(typeof FET_TIERS)[number]["id"]>("car");
  const [spendIx, setSpendIx] = useState(1);
  const tier = FET_TIERS.find((t) => t.id === id) ?? FET_TIERS[0];
  const deposit = availability?.deposit_ugx ?? 0;
  const months = availability?.pay_in_parts_months ?? 0;
  const stock = availability?.models[TIER_CODE[tier.id]];
  const monthly = deposit > 0 && months > 0 ? Math.ceil((tier.priceUgx - deposit) / months) : 0;
  // Saving at the tested 13.9% (CTI GmbH): the figure the proof supports, labelled as such.
  const spend = SPEND[tier.id][spendIx] ?? SPEND[tier.id][1];
  const saving = Math.round((spend * SAVINGS.verified) / 100 / 1000) * 1000;
  const payback = saving > 0 ? Math.ceil(tier.priceUgx / saving) : 0;

  return (
    <div role="tabpanel" aria-label="Fuel Eco Tech">
      <p className="t-label text-ink-muted">What do you drive?</p>
      <div role="radiogroup" aria-label="Vehicle type" className="mt-4 grid grid-cols-4 gap-2">
        {FET_TIERS.map((t) => {
          const on = t.id === id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setId(t.id)}
              className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 text-center transition-colors duration-150 ${
                on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-ink"
              }`}
            >
              <VehicleIcon kind={t.id} className="h-6 w-auto" />
              <span className="text-[0.75rem] leading-tight font-medium">{t.label.split(" / ")[0]}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
        <div>
          <p className="text-ink font-numeric text-[2rem] sm:text-[2.5rem] font-bold leading-none tracking-[-0.035em]">{formatUgx(tier.priceUgx)}</p>
          <p className="t-small text-ink-muted mt-2">{tier.model} · fitted · {tier.examples}</p>
          {monthly > 0 && <p className="t-small text-ink mt-1 font-numeric">or {formatUgx(deposit)} today, then {months} × {formatUgx(monthly)}</p>}
        </div>
        {stock && (
          <p className="t-small font-semibold text-ok-ink">
            <span aria-hidden="true" className={`mr-2 inline-block size-2 rounded-full ${stock.status === "order" ? "bg-ink-muted" : "bg-ok-ink"}`} />
            {stock.status === "in_stock" ? "In stock in Kampala" : stock.status === "low" ? `Only ${stock.left} left` : "Available to order"}
          </p>
        )}
      </div>

      <div className="mt-5 rounded-2xl bg-paper-deep p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="t-small text-ink-soft">Your fuel spend a month</p>
          <div role="radiogroup" aria-label="Monthly fuel spend" className="flex gap-1.5">
            {SPEND[tier.id].map((v, i) => (
              <button key={v} type="button" role="radio" aria-checked={i === spendIx} onClick={() => setSpendIx(i)}
                className={`min-h-9 rounded-full px-3 text-[0.8125rem] font-semibold font-numeric transition-colors duration-150 ${i === spendIx ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-line"}`}>
                {short(v)}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-ink" aria-live="polite">
          <span className="font-bold font-numeric">Save about {formatUgx(saving)} a month</span>
          <span className="t-small text-ink-muted"> · pays for itself in about {payback} months</span>
        </p>
        <p className="t-small text-ink-muted mt-1">At the 13.9% measured in the German test. {FET_GUARANTEE_ENABLED ? "At least 5% after 30 days, or your money back." : "Results vary by vehicle."}</p>
      </div>

      <Link
        href={`/products/fuel-eco-tech/buy?tier=${tier.id}`}
        className="q-btn mt-6 w-full min-h-14 bg-ink text-paper hover:bg-black text-base"
      >
        {deposit > 0 ? `Buy now · ${formatUgx(deposit)} deposit` : `Buy now · ${formatUgx(tier.priceUgx)}`}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <p className="t-small text-ink-muted mt-3 text-center">
        {deposit > 0 ? `Refundable deposit${months > 0 ? `, or ${months} monthly instalments, no extra charge` : ""}. MTN MoMo, Airtel Money or card.` : "MTN MoMo, Airtel Money or card"}
      </p>
    </div>
  );
}

function BatteryPanel({ batteries, prices }: { batteries: typeof VARTA_MODELS; prices: Record<string, number> }) {
  const [k, setK] = useState(keyOf(batteries.find((m) => m.ah >= 70) ?? batteries[0]));
  const [checkout, setCheckout] = useState(false);
  const m = batteries.find((b) => keyOf(b) === k) ?? batteries[0];
  const price = prices[keyOf(m)];
  const series = VARTA_SERIES.find((s) => s.id === m.series);

  return (
    <div role="tabpanel" aria-label="Varta car battery">
      <p className="t-label text-ink-muted">The Ah on your old battery</p>
      <div role="radiogroup" aria-label="Battery size" className="mt-4 grid grid-cols-4 sm:grid-cols-5 gap-2">
        {batteries.map((b) => {
          const on = keyOf(b) === k;
          return (
            <button
              key={keyOf(b)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setK(keyOf(b))}
              className={`min-h-12 rounded-full border px-1 text-center font-numeric text-sm font-medium transition-colors duration-150 ${
                on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-ink"
              }`}
            >
              {b.ah} Ah
            </button>
          );
        })}
      </div>

      <div className="mt-5" aria-live="polite">
        <p className="text-ink font-numeric text-[2rem] sm:text-[2.5rem] font-bold leading-none tracking-[-0.035em]">{formatUgx(price)}</p>
        <p className="t-small text-ink-muted mt-2">Varta {m.code} · {series?.name} · {series?.tag} · VAT included</p>
      </div>

      <button
        type="button"
        onClick={() => setCheckout(true)}
        className="q-btn mt-6 w-full min-h-14 bg-ink text-paper hover:bg-black text-base"
      >
        Buy now · {formatUgx(price)}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>
      <p className="t-small text-ink-muted mt-3 text-center">
        Imported to order, ready in 1–2 weeks · <Link href="/products/varta-batteries#varta-finder" className="q-link">Not sure of the size?</Link>
      </p>

      {checkout && (
        <VartaCheckout
          lines={[{ code: m.code, ah: m.ah, qty: 1, unit: price }]}
          quoteHref={`/enquire?sector=GENERAL&message=${encodeURIComponent(`Varta battery quote request:\n- ${series?.name ?? "Varta"} ${m.code} (${m.ah} Ah), quantity 1\n\nDelivery to: `)}`}
          onClose={() => setCheckout(false)}
        />
      )}
    </div>
  );
}
