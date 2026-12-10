import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Building2, Check, RotateCcw, ShieldCheck, Star, Award } from "lucide-react";
import { Container } from "@/components/system";
import { HeroChooser } from "@/components/sections/HeroChooser";
import { FetStockBadge } from "@/components/sections/FetStockBadge";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { FET_TIERS, TIER_CODE, formatUgx } from "@/lib/fet-pricing";
import { FET_GUARANTEE_ENABLED, VARTA_ENABLED } from "@/lib/config";
import { CONTACT_PHONE, CONTACT_ADDRESS } from "@/lib/constants";
import type { FetAvailability } from "@/lib/fet-availability";
import type { PublicReviews } from "@/lib/api";
import { Faq } from "@/components/ui/faq";
import { isChristmas } from "@/lib/season";
import { ChristmasRoad, FairyLights, FestiveOffers, FestiveRibbon } from "@/components/season/Festive";

/* ─── The home page as a shop front ───────────────────────────────────────────
   Shown when NEXT_PUBLIC_DIGITAL_SALES is on (planning/11–12). Product-commerce
   look approved 9 Dec 2026 (Apple Store / Tesla / Starlink family): white
   cards on a soft grey page, the product on its own tile, one black pill
   button per block, gold only as an accent.
   Order: buy in the hero → the measured result → the shelf → how to buy and
   why it is safe → reviews (once five exist) → questions → close.
   Every figure comes from its source: FET prices from the catalogue
   (lib/fet-pricing), Varta prices from the product records Finance edits,
   the deposit and instalments from the backend, stock from the stock book.  */

const WA = `https://wa.me/${CONTACT_PHONE.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Vitorra, I would like to order: ")}`;
const CARD = "rounded-[28px] bg-paper";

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
  // Christmas dressing, 1 Dec – 6 Jan (lib/season); off the rest of the year.
  const xmas = isChristmas();
  const referralShare = `https://wa.me/?text=${encodeURIComponent("I am fitting Fuel Eco Tech from Vitorra to use less fuel. Put my name in the \"Referred by\" box when you order and you get UGX 100,000 off at fitting: https://vitorra.org/products/fuel-eco-tech/buy?utm_source=whatsapp&utm_medium=referral&utm_campaign=xmas-site")}`;

  return (
    <div className="q-scope bg-paper-deep">
      {/* ══ 1 · Promise left, the shop counter right ═══════════════════════ */}
      {xmas && (
        <div className="pt-16 lg:pt-[6.25rem]">
          <FestiveRibbon deposit={deposit} months={months} varta={VARTA_ENABLED} />
        </div>
      )}
      <section aria-labelledby="shop-hero" className="relative isolate">
        {xmas && <FairyLights className="absolute inset-x-0 top-0 -z-10" />}
        <Container className={`grid grid-cols-1 lg:grid-cols-12 gap-x-14 gap-y-8 items-center pb-10 lg:pb-14 ${xmas ? "pt-20 sm:pt-24 lg:pt-24" : "pt-28 sm:pt-32 lg:pt-40"}`}>
          <div className="lg:col-span-7 q-rise">
            <div className="flex flex-wrap gap-2">
              {xmas && (
                <p className="inline-flex items-center gap-2 rounded-full border border-berry/25 bg-paper px-3.5 py-1.5 t-small font-semibold text-berry">
                  <Star aria-hidden="true" className="size-3.5 fill-current" />
                  Ssekukkulu Ennungi · Merry Christmas
                </p>
              )}
              {anyInStock && (
                <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-1.5 t-small text-ink-soft">
                  <span aria-hidden="true" className="size-2 rounded-full bg-ok-ink" />
                  In stock in Kampala
                </p>
              )}
            </div>
            <h1 id="shop-hero" className="t-display text-ink mt-5 max-w-[40rem]">{xmas ? "Going home for Christmas? Spend less on fuel." : "Why pay more for fuel?"}</h1>
            <p className="t-lead text-ink-soft mt-5 sm:mt-6 max-w-[34rem]">
              Fuel Eco Tech cuts what your vehicle burns. One price with fitting. Pay with MTN MoMo, Airtel Money or card, pick your day, and we fit it in Kampala.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 t-small text-ink-soft">
              <Bullet>13.9% less fuel in a German test*</Bullet>
              {FET_GUARANTEE_ENABLED && <Bullet>30-day fuel-saving guarantee</Bullet>}
              <Bullet>Call or WhatsApp to order</Bullet>
            </ul>
          </div>
          <div className="lg:col-span-5 q-rise">
            <HeroChooser availability={availability} vartaPrices={vartaPrices} />
          </div>
        </Container>
      </section>

      {/* ══ 2 · The measured result, on the real road photo ═══════════════ */}
      <section aria-labelledby="shop-proof">
        <Container className="pb-16 sm:pb-24">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-ink text-ink-fg min-h-[22rem] sm:min-h-[26rem] flex items-end">
            <Image src="/photos/process-road.jpg" alt="" fill sizes="(min-width: 1280px) 1240px, 100vw" className="object-cover -z-20 opacity-80" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(18,18,18,0.85)_0%,rgba(18,18,18,0.25)_75%)] max-sm:bg-[linear-gradient(0deg,rgba(18,18,18,0.9)_0%,rgba(18,18,18,0.2)_100%)]" />
            <div className="w-full p-7 sm:p-12 lg:p-14 flex flex-wrap items-end justify-between gap-8">
              <div className="max-w-[36rem]">
                <p className="t-label text-gold">Tested in Germany, 2025</p>
                <h2 id="shop-proof" className="t-h1 text-ink-fg mt-3">11.52 to 9.92 litres per 100 km.</h2>
                <p className="t-body text-ink-fg/80 mt-3">CTI GmbH measured a VW T5 van over 13,468 km. Your saving depends on the vehicle and how it is driven.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/products/fuel-eco-tech#fet-calculator" className="q-btn min-h-12 border border-ink-fg/35 bg-ink-fg/10 text-ink-fg hover:bg-ink-fg/20 backdrop-blur-sm">Work out your saving</Link>
                <Link href="/products/fuel-eco-tech" className="q-btn min-h-12 text-ink-fg hover:text-gold">Read the test</Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ══ 2b · Christmas: the trip home, four stops (lib/season) ════════ */}
      {xmas && <ChristmasRoad deposit={deposit} months={months} varta={VARTA_ENABLED} />}

      {/* ══ 3 · The shelf ═════════════════════════════════════════════════ */}
      <section aria-labelledby="shop-shelf">
        <Container className="pb-16 sm:pb-24">
          <h2 id="shop-shelf" className="t-h2 text-ink mb-8">Buy online. Pay with MoMo.</h2>
          <ul className={`grid gap-4 sm:gap-5 ${VARTA_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            <ShelfCard
              href="/products/fuel-eco-tech/buy"
              more="/products/fuel-eco-tech"
              image="/products/fet/packshot.png"
              imageAlt="Fuel Eco Tech"
              label="Fuel Eco Tech"
              title="Use less fuel on every trip."
              price={deposit > 0 ? `From ${formatUgx(fetFrom)} fitted · ${formatUgx(deposit)} deposit` : `From ${formatUgx(fetFrom)} fitted`}
              note={<FetStockBadge stock={availability?.models.FI} />}
              cta="Buy"
            />
            {VARTA_ENABLED && (
              <ShelfCard
                href="/products/varta-batteries#varta-finder"
                more="/products/varta-batteries"
                image="/varta/range.webp"
                imageAlt="Varta batteries"
                dark
                label="Varta Batteries"
                title="Start first time, every morning."
                price={vartaFrom ? `From ${formatUgx(vartaFrom)}, VAT included` : "115 models · price on request"}
                note={<span className="t-small text-ink-muted">Imported to order · ready in 1–2 weeks</span>}
                cta="Find my battery"
              />
            )}
            <ShelfCard
              href="/enquire?sector=SEAL"
              more="/products/seal-wound-spray"
              image="/photos/seal-range-pro.png"
              imageAlt="SEAL Wound Spray"
              label="SEAL Wound Spray"
              title="Stop serious bleeding, fast."
              price="FDA-cleared · for fleets, clinics and first responders"
              note={<span className="t-small text-ink-muted">Price on request</span>}
              cta="Get a price"
              secondary
            />
          </ul>
        </Container>
      </section>

      {/* ══ 3b · Christmas: the referral and the fleet offer (lib/season) ═ */}
      {xmas && <FestiveOffers whatsappShare={referralShare} />}

      {/* ══ 4 · How to buy, and why it is safe ════════════════════════════ */}
      <section aria-labelledby="shop-how">
        <Container className="pb-16 sm:pb-24 grid gap-4 sm:gap-5 lg:grid-cols-2">
          <div className={`${CARD} p-7 sm:p-10`}>
            <h2 id="shop-how" className="t-h2 text-ink">Buy in 3 steps, on your phone.</h2>
            <ol className="mt-8 space-y-6">
              {[
                ["Choose", "Pick your vehicle or battery size. The price you see is what you pay. Fuel Eco Tech includes fitting."],
                ["Pay", deposit > 0 ? `Full price, or a refundable ${formatUgx(deposit)} deposit${months > 0 ? ` and ${months} monthly instalments, no extra charge` : ""}. MTN MoMo, Airtel Money or card.` : "MTN MoMo, Airtel Money or card, on a secure Flutterwave page."],
                ["Drive", "We fit your device on the day you booked, or call you when your imported battery arrives, usually within 1–2 weeks."],
              ].map(([t, b], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-paper font-semibold font-numeric">{i + 1}</span>
                  <div>
                    <p className="text-ink font-semibold text-[1.125rem]">{t}</p>
                    <p className="t-body text-ink-soft mt-1">{b}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className={`${CARD} p-7 sm:p-10`}>
            <h2 className="t-h2 text-ink">Safe to buy.</h2>
            <ul className="mt-8 grid gap-x-6 gap-y-7 sm:grid-cols-2">
              {[
                FET_GUARANTEE_ENABLED
                  ? { icon: ShieldCheck, t: "30-day guarantee", b: "At least 5% less fuel after 30 days, or we remove it and refund you." }
                  : { icon: ShieldCheck, t: "Tested, not promised", b: "Independently tested in Germany by CTI GmbH." },
                { icon: RotateCcw, t: "Refundable deposit", b: "Change your mind before fitting and the deposit comes back." },
                { icon: Building2, t: "Ugandan company", b: "Registered with URSB, office on Lumumba Avenue, Kampala." },
                { icon: Award, t: "Certified, insured", b: "ISO 9001, ISO 14001 and Zurich product-liability cover." },
              ].map(({ icon: Icon, t, b }) => (
                <li key={t}>
                  <Icon className="size-6 text-gold-ink" strokeWidth={1.8} aria-hidden="true" />
                  <p className="text-ink font-semibold mt-3">{t}</p>
                  <p className="t-small text-ink-soft mt-1">{b}</p>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* ══ 5 · Reviews: only once five real, approved ones exist ════════ */}
      {reviews.count >= 5 && (
        <section aria-labelledby="shop-reviews">
          <Container className="pb-16 sm:pb-24">
            <h2 id="shop-reviews" className="t-h2 text-ink mb-8">{reviews.average} out of 5, from {reviews.count} customers.</h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {reviews.reviews.slice(0, 6).map((r, i) => (
                <li key={i} className={`${CARD} p-7`}>
                  <span className="inline-flex gap-0.5" aria-label={`${r.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4 text-gold-ink" fill={n <= r.rating ? "currentColor" : "none"} aria-hidden="true" />)}
                  </span>
                  {r.comment && <p className="t-body text-ink mt-4">“{r.comment}”</p>}
                  <p className="t-small text-ink-muted mt-4">{r.name}{r.town ? `, ${r.town}` : ""}</p>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* ══ 6 · Questions buyers ask before paying ═══════════════════════ */}
      <section aria-labelledby="shop-faq">
        <Container className="pb-16 sm:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-4">
            <h2 id="shop-faq" className="t-h2 text-ink">Questions, answered.</h2>
            <p className="t-body text-ink-soft mt-4">Anything else? <a href={WA} target="_blank" rel="noopener noreferrer" className="q-link">WhatsApp us</a> or call {CONTACT_PHONE}. A real person answers.</p>
          </div>
          <div className={`lg:col-span-8 ${CARD} px-6 sm:px-8 py-2`}>
            <Faq
              items={[
                { q: "Which Fuel Eco Tech fits my vehicle?", a: "Pick your vehicle type above: car or mini-bus, SUV, light truck or heavy truck. The full fitting list by engine size is on the Fuel Eco Tech page. Not sure? Send us the make and model on WhatsApp." },
                { q: "Where and when is it fitted?", a: "At our Kampala office, or at your premises in Kampala for fleets. You choose the day when you buy, and our team calls to confirm the time." },
                ...(deposit > 0 ? [{ q: "Can I get my deposit back?", a: `Yes. The ${formatUgx(deposit)} deposit is refundable until your device is fitted.` }] : []),
                ...(months > 0 ? [{ q: "Can I pay in instalments?", a: `Yes, for one or two vehicles: the deposit now, then ${months} equal monthly instalments, starting a month after fitting, with no extra charge. The device remains ours until the last instalment.` }] : []),
                { q: "How do I pay?", a: "With MTN MoMo, Airtel Money or card, on a secure Flutterwave page. You get a receipt by email." },
                ...(VARTA_ENABLED ? [{ q: "Do you supply batteries to fleets and garages?", a: "Yes. Single batteries can be bought online; we import them to order and you collect them at our Lumumba Avenue office, usually within 1–2 weeks. For larger quantities, send your list from the Varta page for a trade quote." }] : []),
              ]}
            />
          </div>
        </Container>
      </section>

      {/* ══ 7 · Close ═════════════════════════════════════════════════════ */}
      <section aria-labelledby="shop-close">
        <Container className="pb-16 sm:pb-24">
          <div className="rounded-[28px] bg-ink text-ink-fg p-8 sm:p-14 flex flex-wrap items-center justify-between gap-8">
            <div className="max-w-[36rem]">
              <h2 id="shop-close" className="t-h2 text-ink-fg">Ready to spend less on fuel?</h2>
              <p className="t-lead text-ink-fg/75 mt-3">Buy online in a few minutes, or call or WhatsApp to order. {CONTACT_ADDRESS.slice(0, 2).join(", ")}.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/products/fuel-eco-tech/buy" className="q-btn min-h-[3.25rem] px-7 bg-gold text-ink hover:bg-gold-light">Buy online <ArrowRight className="size-4" aria-hidden="true" /></Link>
              <a href={WA} target="_blank" rel="noopener noreferrer" className="q-btn min-h-[3.25rem] px-7 border border-ink-fg/35 text-ink-fg hover:bg-ink-fg/10"><WhatsAppIcon className="size-4" />WhatsApp us</a>
              <a href={`tel:${CONTACT_PHONE.replace(/\s/g, "")}`} className="q-btn min-h-[3.25rem] px-7 text-ink-fg hover:text-gold">Call {CONTACT_PHONE}</a>
            </div>
          </div>
          <p className="t-small text-ink-muted mt-6 max-w-[48rem]">*Independent test on a VW T5 van, CTI GmbH, Germany, 2025: 11.52 to 9.92 litres per 100 km. Results vary with the vehicle and how it is driven.</p>
        </Container>
      </section>
    </div>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <Check className="size-4 shrink-0 text-gold-ink" strokeWidth={2.4} aria-hidden="true" />
      {children}
    </li>
  );
}

function ShelfCard({ href, more, image, imageAlt, dark = false, label, title, price, note, cta, secondary = false }: {
  href: string; more: string; image: string; imageAlt: string; dark?: boolean; label: string; title: string; price: string; note: React.ReactNode; cta: string; secondary?: boolean;
}) {
  return (
    <li className={`${CARD} group flex flex-col overflow-hidden`}>
      <Link href={more} tabIndex={-1} aria-hidden="true" className={`relative block aspect-[4/3] ${dark ? "bg-ink" : "bg-paper-tile"}`}>
        <Image src={image} alt="" fill sizes="(min-width: 768px) 30vw, 100vw" className="object-contain p-8 sm:p-10 transition-transform duration-500 ease-quiet group-hover:scale-[1.04]" />
      </Link>
      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <p className="t-label text-gold-ink">{label}</p>
        <h3 className="t-h3 text-ink mt-2">{title}</h3>
        <p className="t-body text-ink-soft mt-2 font-numeric">{price}</p>
        <div className="mt-1 min-h-6">{note}</div>
        <div className="mt-auto pt-6 flex items-center gap-5">
          <Link href={href} className={`q-btn min-h-11 px-5 ${secondary ? "border border-line-strong bg-paper text-ink hover:border-ink" : "bg-ink text-paper hover:bg-black"}`}>
            {cta}<span className="sr-only">: {imageAlt}</span>
          </Link>
          <Link href={more} className="text-ink font-semibold hover:text-gold-ink">Learn more<span className="sr-only"> about {imageAlt}</span></Link>
        </div>
      </div>
    </li>
  );
}
