"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { VehicleIcon } from "@/components/ui/VehicleIcon";
import { FET_TIERS, TIER_CODE, formatUgx } from "@/lib/fet-pricing";
import type { FetAvailability } from "@/lib/fet-availability";

/* ─── "What do you drive?" — the hero's one question ──────────────────────────
   Starlink asks for an address and answers with a price and a date. We ask
   for the vehicle and answer with the installed price, today's deposit and
   stock, then one button. Tapping a vehicle swaps the answer at once (no
   animation: it is a direct response, and people tap through all four). The
   Buy button carries the choice into the checkout (?tier=).               */

export function HeroChooser({ availability }: { availability: FetAvailability | null }) {
  const [id, setId] = useState<(typeof FET_TIERS)[number]["id"]>("car");
  const tier = FET_TIERS.find((t) => t.id === id) ?? FET_TIERS[0];
  const deposit = availability?.deposit_ugx ?? 0;
  const months = availability?.pay_in_parts_months ?? 0;
  const stock = availability?.models[TIER_CODE[tier.id]];

  return (
    <div className="rounded-frame border border-ink-line bg-[rgba(20,19,17,0.72)] backdrop-blur-md p-5 sm:p-6">
      <p className="t-label text-ink-fg-muted">What do you drive?</p>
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
              className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-frame border px-1 text-center transition-colors duration-150 ${
                on ? "border-gold bg-ink-fg text-ink" : "border-ink-line text-ink-fg hover:border-ink-fg-muted"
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
          <p className="text-ink-fg font-numeric text-[1.75rem] sm:text-[2rem] font-semibold leading-none tracking-[-0.03em]">{formatUgx(tier.priceUgx)}</p>
          <p className="t-small text-ink-fg-muted mt-2">{tier.model} · fitted · {tier.examples}</p>
        </div>
        {stock && (
          <p className="t-small text-ink-fg">
            <span aria-hidden="true" className={`mr-2 inline-block size-2 rounded-full ${stock.status === "order" ? "bg-ink-fg-muted" : "bg-[#3DBE7A]"}`} />
            {stock.status === "in_stock" ? "In stock in Kampala" : stock.status === "low" ? `Only ${stock.left} left` : "Available to order"}
          </p>
        )}
      </div>

      <Link
        href={`/products/fuel-eco-tech/buy?tier=${tier.id}`}
        className="q-btn mt-5 w-full min-h-[3.25rem] bg-gold text-ink hover:bg-gold-light inline-flex items-center justify-center gap-2 font-semibold"
      >
        {deposit > 0 ? `Buy now · ${formatUgx(deposit)} today` : `Buy now · ${formatUgx(tier.priceUgx)}`}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <p className="t-small text-ink-fg-muted mt-3 text-center">
        {deposit > 0 ? `Refundable deposit${months > 0 ? `, or pay over ${months} months, no fee` : ""} · MTN, Airtel or card` : "MTN, Airtel Money or card"}
      </p>
    </div>
  );
}
