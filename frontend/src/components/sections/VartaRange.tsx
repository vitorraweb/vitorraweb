"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { VartaCheckout } from "@/components/sections/VartaCheckout";
import { VARTA_MODELS } from "@/lib/varta-range";
import { VARTA_SERIES } from "@/lib/varta-content";

/* ─── Varta range finder and shop ─────────────────────────────────────────────
   Filter by type, search by capacity or code, add models to a list with a
   quantity. Models with an approved price (entered by Finance in Admin →
   Products, VAT inclusive) show it and can be bought online, collected
   ex-works from the Kampala office. Models without one say "Price on quote";
   any list can still be sent as a quote request through the enquiry form.   */

const PAGE = 12;
const MAX_LINES = 25;

const ugx = (n: number) => `UGX ${n.toLocaleString("en-UG")}`;

export function VartaRange({ prices = {} }: { prices?: Record<string, number> }) {
  const [checkout, setCheckout] = useState(false);
  const [series, setSeries] = useState<string>("all");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [list, setList] = useState<Record<string, number>>({});

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = VARTA_MODELS.filter((m) => {
      if (series === "priced" ? !prices[`${m.code}|${m.ah}`] : series !== "all" && m.series !== series) return false;
      if (!needle) return true;
      return m.code.toLowerCase().includes(needle) || String(m.ah) === needle.replace(/ah$/, "") || m.casing.toLowerCase().includes(needle);
    });
    // Models that can be paid for online come first; the rest keep the supplier's order.
    return list.sort((a, b) => Number(!prices[`${a.code}|${a.ah}`]) - Number(!prices[`${b.code}|${b.ah}`]));
  }, [series, q, prices]);

  const key = (m: { code: string; ah: number }) => `${m.code}|${m.ah}`;
  const lines = Object.entries(list);
  const total = lines.reduce((n, [, v]) => n + v, 0);
  const unpriced = lines.filter(([k]) => !prices[k]).length;
  const value = lines.reduce((sum, [k, n]) => sum + (prices[k] ?? 0) * n, 0);
  const buyable = lines.length > 0 && unpriced === 0 && lines.length <= MAX_LINES;

  // While the basket bar shows, the phone contact dock steps aside (globals.css).
  const hasLines = lines.length > 0;
  useEffect(() => {
    if (hasLines) document.body.dataset.ownBar = "";
    else delete document.body.dataset.ownBar;
    return () => { delete document.body.dataset.ownBar; };
  }, [hasLines]);

  const setQty = (k: string, n: number) =>
    setList((cur) => {
      const next = { ...cur };
      if (n <= 0) delete next[k];
      else if (n <= 500) next[k] = n; // the server accepts up to 500 per line
      return next;
    });

  const message = useMemo(() => {
    const out = Object.entries(list).slice(0, MAX_LINES).map(([k, n]) => {
      const [code, a] = k.split("|");
      const m = VARTA_MODELS.find((x) => x.code === code && String(x.ah) === a);
      const name = VARTA_SERIES.find((s) => s.id === m?.series)?.name ?? "Varta";
      return `- ${name} ${code} (${a} Ah), quantity ${n}`;
    });
    return `Varta battery quote request:\n${out.join("\n")}\n\nDelivery to: `;
  }, [list]);
  const href = `/enquire?sector=GENERAL&message=${encodeURIComponent(message)}`;

  const visible = rows.slice(0, shown);

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div role="group" aria-label="Battery type" className="flex flex-wrap gap-2">
          {[{ id: "all", name: "All" }, ...(Object.keys(prices).length ? [{ id: "priced", name: "Buy online" }] : []), ...VARTA_SERIES].map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={series === s.id}
              onClick={() => { setSeries(s.id); setShown(PAGE); }}
              className={`q-btn min-h-11 px-4 border text-sm ${series === s.id ? "bg-ink text-paper border-ink" : "border-line-strong text-ink hover:border-ink"}`}
            >
              {s.name}
            </button>
          ))}
        </div>
        <label className="block lg:w-72">
          <span className="t-label text-ink-muted block mb-2">Find by capacity or code</span>
          <input
            type="search"
            inputMode="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
            placeholder="For example 70 or E24"
            className="w-full min-h-11 border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-gold"
          />
        </label>
      </div>

      <p className="t-small text-ink-muted mt-6" aria-live="polite">
        {rows.length} {rows.length === 1 ? "model" : "models"}
      </p>

      {/* List */}
      <ul className="mt-4 border-t border-line-strong">
        {visible.map((m) => {
          const k = key(m);
          const n = list[k] ?? 0;
          const sName = VARTA_SERIES.find((s) => s.id === m.series)?.name;
          return (
            <li key={k} className="border-b border-line py-5 grid gap-4 md:grid-cols-12 md:items-center">
              <div className="md:col-span-3">
                <p className="font-display text-[1.375rem] leading-tight text-ink">{m.code} <span className="text-ink-muted">· {m.ah} Ah</span></p>
                <p className="t-small text-ink-muted mt-1">{sName}</p>
                <p className="mt-2 font-numeric text-ink">{prices[k] ? <>{ugx(prices[k])} <span className="t-small text-ink-muted">incl. VAT</span></> : <span className="t-small text-ink-muted">Price on quote</span>}</p>
              </div>
              <dl className="md:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 t-small">
                <div><dt className="text-ink-muted">Cold start</dt><dd className="text-ink font-numeric">{m.cca} A</dd></div>
                <div><dt className="text-ink-muted">Size (mm)</dt><dd className="text-ink font-numeric">{m.lengthMm} × {m.widthMm} × {m.heightMm}</dd></div>
                <div><dt className="text-ink-muted">Weight</dt><dd className="text-ink font-numeric">{m.kg} kg</dd></div>
                <div><dt className="text-ink-muted">Case code</dt><dd className="text-ink font-numeric">{m.casing}</dd></div>
              </dl>
              <div className="md:col-span-3 md:justify-self-end">
                {n === 0 ? (
                  <button type="button" onClick={() => setQty(k, 1)} className={`q-btn min-h-11 w-full md:w-auto ${prices[k] ? "bg-ink text-paper hover:bg-black" : "border border-line-strong text-ink hover:border-ink"}`}>
                    {prices[k] ? "Add to basket" : "Add to quote"}
                  </button>
                ) : (
                  <div className="inline-flex items-center overflow-hidden rounded-full border border-ink" role="group" aria-label={`Quantity for ${m.code}`}>
                    <button type="button" aria-label="One fewer" onClick={() => setQty(k, n - 1)} className="size-11 text-lg text-ink hover:bg-paper-deep">−</button>
                    <input
                      aria-label={`Quantity of ${m.code}`}
                      inputMode="numeric"
                      value={n}
                      onChange={(e) => setQty(k, parseInt(e.target.value.replace(/\D/g, "") || "0", 10))}
                      className="w-14 h-11 text-center bg-transparent text-base text-ink font-numeric"
                    />
                    <button type="button" aria-label="One more" onClick={() => setQty(k, n + 1)} className="size-11 text-lg text-ink hover:bg-paper-deep">+</button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {rows.length === 0 && (
        <p className="t-body text-ink-soft mt-8">No model matches that. Tell us the vehicle instead and we will find the right battery.</p>
      )}

      {rows.length > shown && (
        <div className="mt-8">
          <button type="button" onClick={() => setShown((s) => s + PAGE * 2)} className="q-btn min-h-12 px-6 border border-line-strong text-ink hover:border-ink">
            Show more ({rows.length - shown} left)
          </button>
        </div>
      )}

      {/* The quote bar: appears once something is chosen, never covers the list */}
      <div className="h-24" aria-hidden={lines.length === 0} style={{ display: lines.length ? undefined : "none" }} />
      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper q-scope" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <div className="q-container py-3 flex items-center justify-between gap-4">
            <p className="t-small text-ink">
              <span className="font-medium">{total}</span> {total === 1 ? "battery" : "batteries"}
              {buyable ? <>, <span className="font-medium font-numeric">{ugx(value)}</span></> : unpriced > 0 ? <span className="text-ink-muted"> · {unpriced} on quote</span> : null}
              {lines.length > MAX_LINES && <span className="text-ink-muted"> (first {MAX_LINES} sent)</span>}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Link href={href} className={`q-btn min-h-12 shrink-0 ${buyable ? "border border-line-strong text-ink hover:border-ink hidden sm:inline-flex" : "bg-ink text-paper hover:bg-black"}`}>Request a quote</Link>
              {buyable && <button type="button" onClick={() => setCheckout(true)} className="q-btn min-h-12 bg-ink text-paper hover:bg-black shrink-0">Buy now</button>}
            </div>
          </div>
        </div>
      )}
      {checkout && buyable && (
        <VartaCheckout
          lines={lines.map(([k, n]) => { const [code, a] = k.split("|"); return { code, ah: Number(a), qty: n, unit: prices[k] }; })}
          quoteHref={href}
          onClose={() => setCheckout(false)}
        />
      )}
    </div>
  );
}
