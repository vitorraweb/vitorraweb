import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Check, ShieldCheck, Star } from "lucide-react";
import { Section, Container, Heading, Text, Label, ButtonLink } from "@/components/system";
import { FetStockBadge } from "@/components/sections/FetStockBadge";
import { FET_TIERS, TIER_CODE, formatUgx } from "@/lib/fet-pricing";
import { FET_GUARANTEE_ENABLED, FET_GUARANTEE_TEXT, VARTA_ENABLED } from "@/lib/config";
import type { FetAvailability } from "@/lib/fet-availability";
import type { PublicReviews } from "@/lib/api";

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
      {/* ══ 1 · One promise, one action ═══════════════════════════════════ */}
      <Section tone="paper" className="!pt-24 sm:!pt-28 lg:!pt-36 !pb-14 lg:!pb-20" aria-labelledby="shop-hero">
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 q-rise">
            <Label className="mb-6">Fuel Eco Tech · Fitted in Kampala</Label>
            <Heading as="h1" size="display" id="shop-hero" className="text-ink max-w-[36rem]">
              Spend less on fuel, from your next fill-up.
            </Heading>
            <Text size="lead" className="mt-6 max-w-[33rem]">
              Choose your vehicle, see one price with fitting included, book a day and pay by mobile money or card. No salesperson needed.
            </Text>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/products/fuel-eco-tech/buy">Buy online from {formatUgx(fetFrom)}</ButtonLink>
              <ButtonLink href="/products/fuel-eco-tech#fet-calculator" variant="secondary">Estimate your saving</ButtonLink>
            </div>
            <ul className="mt-8 grid gap-2 t-small text-ink-soft sm:grid-cols-2 max-w-[34rem]">
              {deposit > 0 && <Bullet>Refundable deposit of {formatUgx(deposit)}</Bullet>}
              {months > 0 && <Bullet>Or pay in {months} months, no fee</Bullet>}
              <Bullet>MTN, Airtel Money or card</Bullet>
              {anyInStock && <Bullet>In stock in Kampala</Bullet>}
            </ul>
            <p className="t-small text-ink-muted mt-6 max-w-[34rem]">
              Independent test, VW T5 van (CTI GmbH, Germany, 2025): fuel use fell 13.9%. Results vary with the vehicle and how it is driven.
            </p>
          </div>
          <div className="lg:col-span-6 q-rise">
            <div className="relative aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5] overflow-hidden rounded-frame bg-paper-deep">
              <Image src="/photos/hero-02-fet.jpg" alt="Fuel Eco Tech device fitted in a vehicle engine bay" fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          </div>
        </Container>
      </Section>

      {/* ══ 2 · The shelf ════════════════════════════════════════════════ */}
      <Section tone="cream" aria-labelledby="shop-shelf">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10 sm:mb-12">
            <div>
              <Label className="mb-5">Shop</Label>
              <Heading as="h2" size="h2" id="shop-shelf" className="text-ink">Buy what keeps your vehicles moving.</Heading>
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
              price={`From ${formatUgx(fetFrom)}, fitted`}
              note={<FetStockBadge stock={availability?.models.FI} />}
              cta="Buy online"
            />
            {VARTA_ENABLED && (
              <ShelfCard
                href="/products/varta-batteries#varta-range"
                image="/varta/range.webp"
                imageAlt="Varta batteries: Black, Silver, Silver AGM and Blue Dynamic"
                dark
                label="Varta Batteries"
                title="Start every morning, first time."
                price={vartaFrom ? `From ${formatUgx(vartaFrom)}, VAT included` : "115 models · price on quote"}
                note={<span className="t-small text-ink-muted">Collect in Kampala · trade quotes for fleets</span>}
                cta="Shop batteries"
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

      {/* ══ 3 · How buying works ═════════════════════════════════════════ */}
      <Section tone="paper" aria-labelledby="shop-how">
        <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <Label className="mb-5">How buying works</Label>
            <Heading as="h2" size="h2" id="shop-how" className="text-ink">Three steps, all on your phone.</Heading>
            <Text className="mt-5">Questions at any point? WhatsApp or call us and a person answers.</Text>
          </div>
          <ol className="lg:col-span-8 grid gap-px bg-line border border-line md:grid-cols-3">
            {[
              ["Choose", "Pick your vehicle or battery. The price you see is the price you pay at checkout, with fitting included for Fuel Eco Tech."],
              ["Pay", deposit > 0 ? `Pay in full, or a refundable ${formatUgx(deposit)} deposit${months > 0 ? ` and the rest over ${months} months, no fee` : ""}. Mobile money or card.` : "Mobile money or card, on a secure Flutterwave page."],
              ["Drive", "We fit your device on the day you booked, or call you when your batteries are ready to collect."],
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
    </>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <Check className="size-4 mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />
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
