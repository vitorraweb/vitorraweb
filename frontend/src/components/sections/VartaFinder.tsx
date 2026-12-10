"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { VartaCheckout } from "@/components/sections/VartaCheckout";
import { VARTA_MODELS, type VartaModel, type VartaSeriesId } from "@/lib/varta-range";
import { VARTA_SERIES } from "@/lib/varta-content";
import { CONTACT_PHONE } from "@/lib/constants";

/* ─── "Which battery do you need?" — the Varta page's one question ────────────
   Same pattern as the FET hero chooser: ask what the customer knows (the
   vehicle, then the Ah printed on the old battery), answer with the matching
   models, the price and one Buy button. The vehicle → type mapping is Varta's
   own wording (lib/varta-content). Nothing is claimed about fit beyond what we
   do: we check the type before collection (FAQ). Unpriced models get a
   WhatsApp price request with the model already written, never a long form.
   Below the finder, every model with an approved price is one tap from paying. */

const ugx = (n: number) => `UGX ${n.toLocaleString("en-UG")}`;
const wa = (text: string) => `https://wa.me/${CONTACT_PHONE.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(text)}`;
const keyOf = (m: { code: string; ah: number }) => `${m.code}|${m.ah}`;
const seriesName = (id: VartaSeriesId) => VARTA_SERIES.find((s) => s.id === id)?.name ?? "Varta";

const VEHICLES: { id: string; label: string; hint: string; series: VartaSeriesId[] }[] = [
  { id: "family", label: "Everyday car", hint: "Family cars with moderate power needs", series: ["blue"] },
  { id: "power", label: "High-power car", hint: "Petrol or diesel, many electrics, no Start-Stop", series: ["silver"] },
  { id: "ss", label: "Start-Stop car", hint: "Engine switches off at the lights. If the old battery says AGM, choose an AGM", series: ["efb", "agm"] },
  { id: "old", label: "Older car", hint: "Built before 2000", series: ["black"] },
  { id: "heavy", label: "Truck, bus or machine", hint: "Larger or specialty batteries", series: ["heavy", "pro"] },
];

export function VartaFinder({ prices }: { prices: Record<string, number> }) {
  const [vehicle, setVehicle] = useState(VEHICLES[0].id);
  const [ah, setAh] = useState<number | null>(null);
  const [buy, setBuy] = useState<VartaModel | null>(null);
  const answer = useRef<HTMLDivElement>(null);
  // On a phone the answer sits below the questions: bring it into view once the Ah is picked.
  const pickAh = (n: number | null) => {
    setAh(n);
    if (n != null && window.innerWidth < 1024) requestAnimationFrame(() => answer.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const v = VEHICLES.find((x) => x.id === vehicle) ?? VEHICLES[0];
  const inSeries = useMemo(() => VARTA_MODELS.filter((m) => v.series.includes(m.series)), [v]);
  const ahs = useMemo(() => [...new Set(inSeries.map((m) => m.ah))].sort((a, b) => a - b), [inSeries]);
  const matches = useMemo(() => {
    const list = ah == null ? inSeries : inSeries.filter((m) => m.ah === ah);
    // Buyable first, then by capacity: the customer sees what they can pay for now.
    return [...list].sort((a, b) => Number(!prices[keyOf(a)]) - Number(!prices[keyOf(b)]) || a.ah - b.ah);
  }, [inSeries, ah, prices]);
  const shown = matches.slice(0, ah == null ? 4 : 6);
  // The shelf shows the popular sizes (EADL's firm-priced models), not all 80-plus priced ones.
  const POPULAR = ["A14", "B31", "C30", "E24", "E44", "LFS60", "LFS75", "J3"];
  const priced = VARTA_MODELS.filter((m) => prices[keyOf(m)] && POPULAR.includes(m.code)).sort((a, b) => prices[keyOf(a)] - prices[keyOf(b)]);

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      {/* The question */}
      <div className="lg:col-span-5">
        <fieldset>
          <legend className="t-label text-ink-muted">1 · What do you drive?</legend>
          <div className="mt-4 grid gap-2">
            {VEHICLES.map((x) => {
              const on = x.id === vehicle;
              return (
                <label key={x.id} className={`cursor-pointer rounded-frame border px-4 py-3 transition-colors duration-150 ${on ? "border-ink bg-paper" : "border-line bg-paper hover:border-ink"}`}>
                  <input type="radio" name="varta-vehicle" value={x.id} checked={on} onChange={() => { setVehicle(x.id); setAh(null); }} className="sr-only" />
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-ink font-medium">{x.label}</span>
                    <span className="hidden sm:inline t-small text-ink-muted text-right">{x.series.map(seriesName).join(" or ")}</span>
                  </span>
                  <span className="block t-small text-ink-muted mt-0.5">{x.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className="t-label text-ink-muted">2 · The Ah on your old battery</legend>
          <p className="t-small text-ink-muted mt-2">It is printed on the label, for example &ldquo;70Ah&rdquo;.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" aria-pressed={ah == null} onClick={() => pickAh(null)} className={`q-btn min-h-11 px-4 border text-sm ${ah == null ? "bg-ink text-paper border-ink" : "border-line bg-paper text-ink hover:border-ink"}`}>Not sure</button>
            {ahs.map((n) => (
              <button key={n} type="button" aria-pressed={ah === n} onClick={() => pickAh(n)} className={`q-btn min-h-11 px-4 border text-sm font-numeric ${ah === n ? "bg-ink text-paper border-ink" : "border-line bg-paper text-ink hover:border-ink"}`}>{n} Ah</button>
            ))}
          </div>
        </fieldset>

        <a href={wa("Hello Vitorra, which Varta battery fits my vehicle? Make, model and year: ")} target="_blank" rel="noopener noreferrer" className="mt-8 flex items-start gap-3 rounded-frame border border-line p-4 hover:border-ink">
          <MessageCircle className="size-5 mt-0.5 shrink-0 text-ok-ink" aria-hidden="true" />
          <span className="t-small text-ink-soft"><span className="text-ink font-medium">Not sure? Send us a photo on WhatsApp</span> of your old battery&rsquo;s label, or the make, model and year. A person replies with the right model and its price.</span>
        </a>
      </div>

      {/* The answer */}
      <div ref={answer} className="lg:col-span-7 scroll-mt-24" aria-live="polite">
        <p className="t-label text-ink-muted">{matches.length} {matches.length === 1 ? "battery matches" : "batteries match"}</p>
        <ul className="mt-4 grid gap-3">
          {shown.map((m) => {
            const price = prices[keyOf(m)];
            return (
              <li key={keyOf(m)} className="rounded-frame border border-line-strong bg-paper p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                  <div>
                    <p className="t-small text-ink-muted">{seriesName(m.series)}</p>
                    <p className="t-h3 text-ink mt-1">Varta {m.code} <span className="text-ink-muted">· {m.ah} Ah</span></p>
                    <p className="t-small text-ink-muted mt-2 font-numeric">Cold start {m.cca} A · case {m.casing} · {m.lengthMm} × {m.widthMm} × {m.heightMm} mm</p>
                  </div>
                  <div className="text-left sm:text-right">
                    {price ? (
                      <>
                        <p className="font-numeric text-[1.5rem] font-semibold leading-none tracking-[-0.02em] text-ink">{ugx(price)}</p>
                        <p className="t-small text-ink-muted mt-1.5">VAT included · ready in 1–2 weeks</p>
                      </>
                    ) : (
                      <p className="t-small text-ink-muted">Price on request</p>
                    )}
                  </div>
                </div>
                <div className="mt-5">
                  {price ? (
                    <button type="button" onClick={() => setBuy(m)} className="q-btn min-h-12 w-full sm:w-auto px-6 bg-ink text-paper hover:bg-black inline-flex items-center justify-center gap-2">
                      Buy now · {ugx(price)} <ArrowRight className="size-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <a href={wa(`Hello Vitorra, what is the price of the Varta ${m.code} (${m.ah} Ah, ${seriesName(m.series)})? Quantity: 1`)} target="_blank" rel="noopener noreferrer" className="q-btn min-h-12 w-full sm:w-auto px-6 border border-line-strong text-ink hover:border-ink inline-flex items-center justify-center gap-2">
                      <MessageCircle className="size-4" aria-hidden="true" /> Ask the price on WhatsApp
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {matches.length > shown.length && (
          <p className="t-small text-ink-muted mt-4">
            {matches.length - shown.length} more {ah == null ? "in this type. Pick the Ah to narrow it down, or" : "match."} <a href="#varta-range" className="q-link">see the full range</a>.
          </p>
        )}
        <p className="t-small text-ink-muted mt-4">Check that the case code and size match your old battery. We confirm the type before we order it in for you.</p>
      </div>

      {/* Ready to buy today: every priced model, one tap from paying */}
      {priced.length > 0 && (
        <div className="lg:col-span-12">
          <p className="t-label text-ink-muted">Popular sizes</p>
          <ul className="mt-4 grid gap-px bg-line border border-line sm:grid-cols-2 lg:grid-cols-4">
            {priced.map((m) => (
              <li key={keyOf(m)} className="bg-paper p-5 flex flex-col">
                <p className="t-small text-ink-muted">{seriesName(m.series)}</p>
                <p className="text-ink font-medium mt-1">Varta {m.code} · {m.ah} Ah</p>
                <p className="font-numeric text-ink mt-3">{ugx(prices[keyOf(m)])}</p>
                <button type="button" onClick={() => setBuy(m)} className="q-btn mt-4 min-h-11 border border-ink text-ink hover:bg-ink hover:text-paper">Buy now</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {buy && prices[keyOf(buy)] && (
        <VartaCheckout
          lines={[{ code: buy.code, ah: buy.ah, qty: 1, unit: prices[keyOf(buy)] }]}
          quoteHref={`/enquire?sector=GENERAL&message=${encodeURIComponent(`Varta battery quote request:\n- ${seriesName(buy.series)} ${buy.code} (${buy.ah} Ah), quantity 1\n\nDelivery to: `)}`}
          onClose={() => setBuy(null)}
        />
      )}
    </div>
  );
}
