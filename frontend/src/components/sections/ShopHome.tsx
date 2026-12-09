import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Check, ShieldCheck, Star } from "lucide-react";
import { Section, Container, Heading, Text, Label } from "@/components/system";
import { HeroChooser } from "@/components/sections/HeroChooser";
import { FetStockBadge } from "@/components/sections/FetStockBadge";
import { FET_TIERS, TIER_CODE, formatUgx } from "@/lib/fet-pricing";
import { FET_GUARANTEE_ENABLED, FET_GUARANTEE_TEXT, VARTA_ENABLED } from "@/lib/config";
import type { FetAvailability } from "@/lib/fet-availability";
import type { PublicReviews } from "@/lib/api";
import { Faq } from "@/components/ui/faq";

/* ─── The home page as a shop front ───────────────────────────────────────────
   Shown when NEXT_PUBLIC_DIGITAL_SALES is on (planning/11–12). One promise and
   one action first (Starlink: one input, one price, one date), then the shelf
   (FET, Varta, SEAL) with real prices, then how buying works and why it is
   safe. Every figure comes from its source: FET prices from the catalogue
   (lib/fet-pricing), Varta prices from the product records Finance edits,
   the deposit and instalments from the backend, stock from the stock book.  */

export function ShopHome({
  availability,
  vartaPrices,
  reviews,
}: {
  availability: FetAvailability | null;
  vartaPrices: Record<string, number>;
  reviews: PublicReviews;
}) {
  const fetFrom = Math.min(...FET_TIERS.map((t) => t.priceUgx));
  const vartaValues = Object.values(vartaPrices);
  const vartaFrom = vartaValues.length ? Math.min(...vartaValues) : null;
  const deposit = availability?.deposit_ugx ?? 0;
  const months = availability?.pay_in_parts_months ?? 0;
  const anyInStock = FET_TIERS.some((t) => availability?.models[TIER_CODE[t.id]]?.status === "in_stock");

  return (
    <>
      {/* ══ 1 · One promise, one question, one action ═════════════════════
             Full-bleed and dark like the best direct-to-buyer sites: the road
             behind, the promise on the left, and the Starlink move on the right:
             "What do you drive?" answered at once with a price and a button. */}
      <section aria-labelledby="shop-hero" className="relative isolate overflow-hidden bg-ink text-ink-fg">
        <Image src="/photos/process-road.jpg" alt="" fill priority sizes="100vw" className="object-cover -z-20 opacity-70" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(20,19,17,0.94)_0%,rgba(20,19,17,0.78)_45%,rgba(20,19,17,0.35)_100%)] max-lg:bg-[linear-gradient(180deg,rgba(20,19,17,0.55)_0%,rgba(20,19,17,0.92)_55%,rgba(20,19,17,1)_100%)]" />
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-x-14 gap-y-8 lg:gap-y-0 items-center lg:content-center pt-28 pb-14 sm:pt-32 lg:pt-40 lg:pb-24 lg:min-h-[min(54rem,92svh)]">
          {/* Phones: promise → chooser → proof, so the price is on the first screen.
              Laptops: promise and proof on the left, chooser on the right. */}
          <div className="lg:col-span-7 lg:row-start-1 q-rise">
            <p className="t-label text-gold">Fuel Eco Tech · Varta batteries · Kampala</p>
            <h1 id="shop-hero" className="t-display text-ink-fg mt-5 sm:mt-6 max-w-[40rem]">
              Why pay more for fuel?
            </h1>
            <p className="t-lead text-ink-fg/85 mt-5 sm:mt-6 max-w-[34rem]">
              Fuel Eco Tech cuts what your vehicle burns. One price, fitting included. Pay with MTN MoMo, Airtel Money or card, pick your day, and we fit it in Kampala.
            </p>
          </div>
          <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 q-rise">
            <HeroChooser availability={availability} vartaPrices={vartaPrices} />
          </div>
          <div className="lg:col-span-7 lg:row-start-2 lg:self-start q-rise">
            <ul className="lg:mt-8 flex flex-wrap gap-x-6 gap-y-2 t-small text-ink-fg/85">
              <Bullet onInk>Tested in Germany: 13.9% less fuel*</Bullet>
              {FET_GUARANTEE_ENABLED && <Bullet onInk>30-day fuel-saving guarantee</Bullet>}
              {anyInStock && <Bullet onInk>In stock in Kampala</Bullet>}
              <Bullet onInk>Call or WhatsApp to order</Bullet>
            </ul>
            <div className="mt-6 lg:mt-8 flex flex-wrap gap-x-6 gap-y-3">
              <Link href="/products/fuel-eco-tech#fet-calculator" className="q-link text-ink-fg">Work out your saving</Link>
              {VARTA_ENABLED && <Link href="/products/varta-batteries#varta-finder" className="q-link text-ink-fg">Shop car batteries</Link>}
            </div>
          </div>
        </Container>
        <Container>
          <p className="pb-6 text-[0.75rem] leading-snug text-ink-fg-muted max-w-[44rem]">
            *Independent test on a VW T5 van, CTI GmbH, Germany, 2025: 11.52 to 9.92 litres per 100 km. Results vary with the vehicle and how it is driven.
          </p>
        </Container>
      </section>

      {/* ══ 2 · The shelf ════════════════════════════════════════════════ */}
      <Section tone="cream" aria-labelledby="shop-shelf">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10 sm:mb-12">
            <div>
              <Label className="mb-5">Shop</Label>
              <Heading as="h2" size="h2" id="shop-shelf" className="text-ink">Buy online. Pay with MoMo.</Heading>
            </div>
          </div>
          <ul className={`grid gap-4 sm:gap-5 ${VARTA_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            <ShelfCard
              href="/products/fuel-eco-tech/buy"
              image="/products/fet/packshot.png"
              imageAlt="Fuel Eco Tech device"
              dark={false}
              label="Fuel Eco Tech"
              title="Use less fuel on every trip."
              price={deposit > 0 ? `From ${formatUgx(fetFrom)}, fitted · ${formatUgx(deposit)} deposit` : `From ${formatUgx(fetFrom)}, fitted`}
              note={<FetStockBadge stock={availability?.models.FI} />}
              cta="Buy online"
            />
            {VARTA_ENABLED && (
              <ShelfCard
                href="/products/varta-batteries#varta-finder"
                image="/varta/range.webp"
                imageAlt="Varta batteries: Black, Silver, Silver AGM and Blue Dynamic"
                dark
                label="Varta Batteries"
                title="Start first time, every morning."
                price={vartaFrom ? `From ${formatUgx(vartaFrom)}, VAT included` : "115 models · price on quote"}
                note={<span className="t-small text-ink-muted">Collect at our Lumumba Avenue office · trade quotes for fleets</span>}
                cta="Buy a battery"
              />
            )}
            <ShelfCard
              href="/products/seal-wound-spray"
              image="/photos/seal-range-pro.png"
              imageAlt="SEAL hemostatic wound spray"
              dark={false}
              label="SEAL Wound Spray"
              title="Stop serious bleeding, fast."
              price="FDA-cleared · for fleets, clinics and first responders"
              note={<span className="t-small text-ink-muted">Price on quote</span>}
              cta="See SEAL"
            />
          </ul>
        </Container>
      </Section>

      {/* ══ 2b · The measured result, compact (replaces the long pinned
             evidence chapter in shop mode) ═════════════════════════════════ */}
      <Section tone="paper" aria-labelledby="shop-proof">
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5">
            <Label className="mb-5">Tested in Germany</Label>
            <Heading as="h2" size="h2" id="shop-proof" className="text-ink">13.9% less fuel in an independent test.</Heading>
            <Text className="mt-5">CTI GmbH measured a VW T5 van over 13,468 km before and after fitting, in 2025. Your saving depends on the vehicle and how it is driven.</Text>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              <Link href="/products/fuel-eco-tech#fet-calculator" className="q-link">Work out your saving</Link>
              <Link href="/products/fuel-eco-tech" className="q-link">Read the test</Link>
            </div>
          </div>
          <dl className="lg:col-span-7 grid grid-cols-2 gap-px bg-line border border-line">
            <div className="bg-paper p-6 sm:p-8">
              <dt className="t-label text-ink-muted">Before</dt>
              <dd className="mt-3 font-numeric text-ink text-[2.25rem] sm:text-[3rem] font-semibold leading-none tracking-[-0.03em]">11.52</dd>
              <dd className="t-small text-ink-muted mt-2">litres per 100 km</dd>
            </div>
            <div className="bg-paper p-6 sm:p-8">
              <dt className="t-label text-ink-muted">With Fuel Eco Tech</dt>
              <dd className="mt-3 font-numeric text-ink text-[2.25rem] sm:text-[3rem] font-semibold leading-none tracking-[-0.03em]">9.92</dd>
              <dd className="t-small text-ink-muted mt-2">litres per 100 km</dd>
            </div>
          </dl>
        </Container>
      </Section>

      {/* ══ 3 · How buying works ═════════════════════════════════════════ */}
      <Section tone="paper" aria-labelledby="shop-how">
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <Label className="mb-5">How to buy</Label>
            <Heading as="h2" size="h2" id="shop-how" className="text-ink">Buy in 3 steps, on your phone.</Heading>
            <Text className="mt-5">Prefer to talk? Call or WhatsApp to order. A real person answers.</Text>
          </div>
          <ol className="lg:col-span-8 grid gap-px bg-line border border-line md:grid-cols-3">
            {[
              ["Choose", "Pick your vehicle or battery size. The price you see is what you pay. Fuel Eco Tech includes fitting."],
              ["Pay", deposit > 0 ? `Full price, or a refundable ${formatUgx(deposit)} deposit${months > 0 ? ` and the balance in ${months} monthly instalments, no extra charge` : ""}. MTN MoMo, Airtel Money or card.` : "MTN MoMo, Airtel Money or card, on a secure Flutterwave page."],
              ["Drive", "We fit your device on the day you booked, or call you when your battery is ready to collect."],
            ].map(([t, b], i) => (
              <li key={t} className="bg-paper p-6 sm:p-8">
                <p className="t-label text-ink-muted font-numeric">0{i + 1}</p>
                <p className="font-display text-[1.625rem] leading-tight text-ink mt-3">{t}</p>
                <p className="t-body text-ink-soft mt-3">{b}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      {/* ══ 4 · Why it is safe to buy ════════════════════════════════════ */}
      <Section tone="deep" aria-labelledby="shop-trust">
        <Container>
          <h2 id="shop-trust" className="sr-only">Why it is safe to buy from Vitorra</h2>
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ...(FET_GUARANTEE_ENABLED ? [["30-day fuel-saving guarantee", FET_GUARANTEE_TEXT]] : [["Tested, not promised", "Independently tested in Germany by CTI GmbH, with the report on our site."]]),
              ["Refundable until fitted", "Change your mind before the fitting and your deposit comes back."],
              ["A registered Ugandan company", "Vitorra Holdings Limited, registered with URSB, office in Kampala."],
              ["Certified and insured", "ISO 9001 and ISO 14001 certification and Zurich product-liability insurance, listed on our certifications page."],
            ].map(([t, b]) => (
              <li key={t}>
                <ShieldCheck className="size-5 text-gold-text" aria-hidden="true" />
                <p className="text-ink font-medium mt-3">{t}</p>
                <p className="t-small text-ink-soft mt-2">{b}</p>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      {/* ══ 5 · Reviews: only once five real, approved ones exist ════════ */}
      {reviews.count >= 5 && (
        <Section tone="paper" aria-labelledby="shop-reviews">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
              <div>
                <Label className="mb-5">Customer reviews</Label>
                <Heading as="h2" size="h2" id="shop-reviews" className="text-ink">
                  {reviews.average} out of 5, from {reviews.count} customers.
                </Heading>
              </div>
            </div>
            <ul className="grid gap-4 md:grid-cols-3">
              {reviews.reviews.slice(0, 6).map((r, i) => (
                <li key={i} className="rounded-frame border border-line-strong p-6">
                  <span className="inline-flex gap-0.5" aria-label={`${r.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4 text-gold-text" fill={n <= r.rating ? "currentColor" : "none"} aria-hidden="true" />)}
                  </span>
                  {r.comment && <p className="t-body text-ink mt-4">“{r.comment}”</p>}
                  <p className="t-small text-ink-muted mt-4">{r.name}{r.town ? `, ${r.town}` : ""}</p>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      )}

      {/* ══ 6 · Questions buyers ask before paying ═══════════════════════ */}
      <Section tone="paper" rule aria-labelledby="shop-faq">
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <Label className="mb-5">Before you buy</Label>
            <Heading as="h2" size="h2" id="shop-faq" className="text-ink">Questions, answered.</Heading>
            <Text className="mt-5">Anything else? <Link href="/contact" className="q-link">Call or WhatsApp us</Link> and a person answers.</Text>
          </div>
          <div className="lg:col-span-8">
            <Faq
              items={[
                { q: "Which Fuel Eco Tech fits my vehicle?", a: "Pick your vehicle type above: car or mini-bus, SUV, light truck or heavy truck. The full fitting list by engine size is on the Fuel Eco Tech page. Not sure? Send us the make and model on WhatsApp." },
                { q: "Where and when is it fitted?", a: "At our Kampala office, or at your premises in Kampala for fleets. You choose the day when you buy, and our team calls to confirm the time." },
                ...(deposit > 0 ? [{ q: "Can I get my deposit back?", a: `Yes. The ${formatUgx(deposit)} deposit is refundable until your device is fitted.` }] : []),
                ...(months > 0 ? [{ q: "Can I pay in instalments?", a: `Yes, for one or two vehicles: the deposit now, then ${months} equal monthly instalments, starting a month after fitting, with no extra charge. The device remains ours until the last instalment.` }] : []),
                { q: "How do I pay?", a: "With MTN MoMo, Airtel Money or card, on a secure Flutterwave page. You get a receipt by email." },
                ...(VARTA_ENABLED ? [{ q: "Do you supply batteries to fleets and garages?", a: "Yes. Single batteries can be bought online and collected in Kampala. For larger quantities, send your list from the Varta page for a trade quote." }] : []),
              ]}
            />
          </div>
        </Container>
      </Section>
    </>
  );
}

function Bullet({ children, onInk = false }: { children: React.ReactNode; onInk?: boolean }) {
  return (
    <li className="flex gap-2">
      <Check className={`size-4 mt-0.5 shrink-0 ${onInk ? "text-gold" : "text-gold-text"}`} aria-hidden="true" />
      {children}
    </li>
  );
}

function ShelfCard({ href, image, imageAlt, dark, label, title, price, note, cta }: {
  href: string; image: string; imageAlt: string; dark: boolean; label: string; title: string; price: string; note: React.ReactNode; cta: string;
}) {
  return (
    <li>
      <Link href={href} className="group flex h-full flex-col rounded-frame border border-line-strong bg-paper overflow-hidden transition-colors hover:border-ink">
        <div className={`relative aspect-[4/3] ${dark ? "bg-ink" : "bg-paper-deep"}`}>
          <Image src={image} alt={imageAlt} fill sizes="(min-width: 768px) 30vw, 100vw" className="object-contain p-6 sm:p-8 transition-transform duration-500 ease-quiet group-hover:scale-[1.03]" />
        </div>
        <div className="flex flex-1 flex-col p-6">
          <p className="t-label text-ink-muted">{label}</p>
          <p className="font-display text-[1.5rem] leading-tight text-ink mt-3">{title}</p>
          <p className="text-ink font-numeric mt-4">{price}</p>
          <div className="mt-2 min-h-6">{note}</div>
          <span className="mt-auto pt-6 inline-flex items-center gap-2 text-ink font-medium">
            {cta}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  );
}
