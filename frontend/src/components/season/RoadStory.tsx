"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Car, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/navigation";

/* ─── The trip home, as a road you can drive ──────────────────────────────────
   Four stops sit on a road. Tap a stop (or use the arrow keys) and the car
   drives there while the panel below changes to that stop: photo, a few
   words, one button. The car's move is the only on-screen motion and it has
   a purpose (it shows where you are); photos crossfade. Under reduced motion
   the car jumps and nothing slides.                                          */

export type RoadCredit = { author: string; licence: string; licenceUrl?: string; source: string };

export type RoadStop = { kicker: string; title: string; body: string; cta: string; href: string; image: { src: string; alt: string } };

export function RoadStory({ stops, credits }: { stops: RoadStop[]; credits: RoadCredit[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = stops.length;
  const at = (100 / n) * (active + 0.5);
  const go = (k: number, focus = false) => {
    const next = (k + n) % n;
    setActive(next);
    if (focus) tabs.current[next]?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(active + 1, true); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(active - 1, true); }
    if (e.key === "Home") { e.preventDefault(); go(0, true); }
    if (e.key === "End") { e.preventDefault(); go(n - 1, true); }
  };
  const stop = stops[active];

  return (
    <div>
      {/* The road */}
      <div className="relative">
        <div className="relative h-14 overflow-hidden rounded-full bg-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div aria-hidden="true" className="absolute inset-x-8 top-1/2 border-t-2 border-dashed border-gold/45" />
          {/* The car drives to the chosen stop. */}
          <div aria-hidden="true" className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none" style={{ transform: `translateX(${at}%)` }}>
            <span className="absolute left-0 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold text-ink shadow-[0_6px_18px_rgba(197,178,122,0.35)]">
              <Car className="size-5" />
            </span>
          </div>
          <div role="tablist" aria-label="Stops on the trip home" onKeyDown={onKey} className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {stops.map((s, k) => (
              <button
                key={s.kicker}
                ref={(el) => { tabs.current[k] = el; }}
                type="button"
                role="tab"
                id={`road-tab-${k}`}
                aria-selected={k === active}
                aria-controls="road-panel"
                tabIndex={k === active ? 0 : -1}
                onClick={() => go(k)}
                className="group relative grid place-items-center outline-none"
              >
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold transition-[opacity,transform] duration-200 ease-quiet group-focus-visible:ring-2 group-focus-visible:ring-gold ${k === active ? "opacity-0" : "bg-ink-fg/10 text-ink-fg group-hover:scale-110 group-hover:bg-ink-fg/20"}`}>
                  {k + 1}
                </span>
                <span className="sr-only">{s.kicker}</span>
              </button>
            ))}
          </div>
        </div>
        <ol aria-hidden="true" className="mt-3 hidden sm:grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {stops.map((s, k) => (
            <li key={s.kicker} className={`text-center t-small transition-colors duration-200 ${k === active ? "font-semibold text-ink" : "text-ink-muted"}`}>{s.kicker}</li>
          ))}
        </ol>
      </div>

      {/* The stop */}
      <div id="road-panel" role="tabpanel" aria-labelledby={`road-tab-${active}`} className="mt-6 grid overflow-hidden rounded-[28px] bg-paper lg:grid-cols-12">
        <div className="relative aspect-[16/10] bg-paper-tile lg:col-span-7 lg:aspect-auto lg:min-h-[27rem]">
          {stops.map((s, k) => (
            <Image
              key={s.image.src}
              src={s.image.src}
              alt={k === active ? s.image.alt : ""}
              fill
              sizes="(min-width: 1024px) 720px, 100vw"
              priority={k === 0}
              className={`q-grade object-cover transition-[opacity,transform] duration-700 ease-quiet motion-reduce:transition-none ${k === active ? "scale-100 opacity-100" : "scale-[1.03] opacity-0"}`}
            />
          ))}
        </div>
        <div className="flex flex-col p-7 sm:p-10 lg:col-span-5 lg:p-12">
          <p className="t-label text-gold-ink">Stop {active + 1} of {n} · {stop.kicker}</p>
          <h3 className="t-h2 mt-3 text-ink">{stop.title}</h3>
          <p className="t-body mt-4 text-ink-soft">{stop.body}</p>
          <div className="mt-auto flex flex-wrap items-center gap-5 pt-8">
            <Link href={stop.href} className="q-btn min-h-12 bg-ink px-6 text-paper hover:bg-black">{stop.cta}</Link>
            <button type="button" onClick={() => go(active + 1)} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-gold-ink">
              {active === n - 1 ? <><RotateCcw aria-hidden="true" className="size-4" /> Back to the start</> : <>Next stop <ArrowRight aria-hidden="true" className="size-4" /></>}
            </button>
          </div>
        </div>
      </div>
      {/* The licences ask for credit; one quiet line for the whole section keeps the story clean. */}
      <details className="group mt-4 text-[12px] text-ink-muted">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 hover:text-ink [&::-webkit-details-marker]:hidden">
          Photo credits <span aria-hidden="true" className="transition-transform duration-200 group-open:rotate-45">+</span>
        </summary>
        <p className="mt-2 max-w-[48rem] leading-relaxed">
          Road photographs from Wikimedia Commons:{" "}
          {credits.map((c, i) => (
            <span key={c.source}>
              <a href={c.source} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-gold-ink">{c.author}</a>{" "}
              ({c.licenceUrl ? <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer license" className="underline decoration-dotted underline-offset-2">{c.licence}</a> : c.licence})
              {i < credits.length - 1 ? ", " : ". "}
            </span>
          ))}
          Scenes of Ugandan roads, not Vitorra customers.
        </p>
      </details>
    </div>
  );
}
