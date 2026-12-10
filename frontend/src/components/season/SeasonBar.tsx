"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Sparkle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/system";

/* ─── The season bar under the header ─────────────────────────────────────────
   One short message at a time, so the bar never crowds: the greeting on the
   left, an offer in the middle that crossfades every few seconds (paused on
   hover or focus, and not at all under reduced motion), dots to pick one.
   A string of tiny lights runs along the bottom edge.                      */

export type SeasonOffer = { label: string; href: string };

const LIGHTS = ["#E6C65C", "#C62828", "#F3F1EC", "#2E7D32"];

export function SeasonBar({ offers }: { offers: SeasonOffer[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || offers.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setActive((v) => (v + 1) % offers.length), 5200);
    return () => window.clearInterval(t);
  }, [paused, offers.length]);

  return (
    <aside
      aria-label="Christmas at Vitorra"
      className="relative bg-ink text-ink-fg"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Container className="flex h-12 items-center gap-4 sm:gap-6">
        <p className="flex shrink-0 items-center gap-2 font-serif text-[0.95rem] tracking-[0.14em] text-gold uppercase">
          <Sparkle aria-hidden="true" className="size-3.5 fill-current" />
          <span className="hidden sm:inline">Ssekukkulu Ennungi</span>
        </p>
        <span aria-hidden="true" className="hidden h-4 w-px bg-ink-line sm:block" />
        <div className="relative h-full min-w-0 flex-1">
          {offers.map((o, k) => (
            <Link
              key={o.label}
              href={o.href}
              tabIndex={k === active ? 0 : -1}
              aria-hidden={k !== active}
              className={`absolute inset-0 flex items-center gap-2 truncate text-[0.9rem] text-ink-fg/90 transition-[opacity,transform] duration-500 ease-quiet hover:text-gold sm:justify-center ${
                k === active ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1.5 opacity-0"
              }`}
            >
              <span className="truncate">{o.label}</span>
              <ArrowRight aria-hidden="true" className="size-3.5 shrink-0" />
            </Link>
          ))}
        </div>
        {offers.length > 1 && (
          <div className="flex shrink-0 items-center gap-1.5">
            {offers.map((o, k) => (
              <button
                key={o.label}
                type="button"
                onClick={() => setActive(k)}
                aria-label={`Show offer ${k + 1} of ${offers.length}`}
                aria-current={k === active}
                className="grid size-6 place-items-center"
              >
                <span className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-quiet ${k === active ? "w-4 bg-gold" : "w-1.5 bg-ink-fg/35"}`} />
              </button>
            ))}
          </div>
        )}
      </Container>
      {/* Tiny lights along the bottom edge. Decorative. */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-[3px] items-center justify-between overflow-hidden px-2 opacity-90">
        {Array.from({ length: 48 }, (_, i) => (
          <span key={i} className="xmas-bulb block size-[3px] rounded-full" style={{ background: LIGHTS[i % 4], animationDelay: `${((i * 29) % 26) / 10}s` }} />
        ))}
      </div>
    </aside>
  );
}
