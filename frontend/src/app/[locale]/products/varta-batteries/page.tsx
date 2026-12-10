import type { Metadata } from "next";
import { isChristmas } from "@/lib/season";
import { FestiveRibbon } from "@/components/season/Festive";
import Image from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Faq } from "@/components/ui/faq";
import { VartaRange } from "@/components/sections/VartaRange";
import { VartaFinder } from "@/components/sections/VartaFinder";
import { FactStrip } from "@/components/system/imagery";
import { Section, Container, Heading, Text, ButtonLink } from "@/components/system";
import { SectionHead, ContactBand } from "@/components/system/blocks";
import { VARTA_ENABLED, VARTA_LIVE } from "@/lib/config";
import { VARTA_SERIES, VARTA_FACTS, VARTA_FITTING_RULES, VARTA_FAQ } from "@/lib/varta-content";
import { localeAlternates } from "@/lib/seo";
import { CONTACT_PHONE } from "@/lib/constants";
import { getVartaPrices } from "@/lib/api";

/* ─── Varta batteries — Quiet Authority ───────────────────────────────────────
   The Varta range for garages, fleets, dealers and drivers. It states only what
   Varta's catalogue says (attributed to it). Prices appear only where Finance
   has entered an approved price on the product record (Admin → Products);
   everything else stays on quote. Logo and photos from the Varta catalogue
   under the Vitorra–Varta partnership (public/varta/README.md). Hidden by NEXT_PUBLIC_VARTA (see lib/config.ts):
   off = 404, preview = reachable and noindex, live = linked and indexed.     */

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Varta car batteries for garages, fleets and dealers",
    description: "Find the right Varta battery for your vehicle in two taps, pay with MTN MoMo, Airtel Money or card. We import it for you and call you to collect it from our office on Lumumba Avenue, Kampala, usually within 1–2 weeks. Trade quotes for garages and fleets.",
    alternates: localeAlternates(locale, "/products/varta-batteries"),
    robots: VARTA_LIVE ? undefined : { index: false, follow: false },
  };
}

export default async function VartaPage({ params }: { params: Promise<{ locale: string }> }) {
  if (!VARTA_ENABLED) notFound();
  setRequestLocale((await params).locale);
  const prices = await getVartaPrices();
  const priced = Object.keys(prices).length;
  const whatsapp = `https://wa.me/${CONTACT_PHONE.replace(/[^0-9]/g, "")}?text=${encodeURIComponent("Hello Vitorra, which Varta battery fits my vehicle? Make, model and year: ")}`;

  return (
    <>
      <Header />
      <main id="main" className="flex-1 bg-paper pt-16 lg:pt-[6.25rem]">
        {isChristmas() && <FestiveRibbon deposit={0} months={0} varta />}
        {/* ══ Opening ═══════════════════════════════════════════════════════ */}
        <Section tone="paper" className="!pt-14 lg:!pt-20 !pb-12 lg:!pb-16" aria-labelledby="varta-title">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <Image src="/varta/logo.webp" alt="VARTA" width={640} height={129} priority className="h-9 w-auto mb-8 q-rise" />
              <Heading as="h1" size="h1" id="varta-title" className="text-ink max-w-[34rem] q-rise">
                {priced > 0 ? "The right Varta battery, imported for you. Pay online, collect in Kampala." : "The right Varta battery, quoted for your workshop or fleet."}
              </Heading>
              <Text size="lead" className="mt-6 max-w-[32rem] q-rise">
                {priced > 0
                  ? "Tell us what you drive and the Ah on your old battery. We show the matching Varta and its price. Pay with MTN MoMo, Airtel Money or card, and we import it to order, usually ready in 1–2 weeks."
                  : "Choose from the Varta range by type, capacity and size. Build your list, send it, and we reply with a written quote."}
              </Text>
              <div className="mt-10 flex flex-wrap gap-3 q-rise">
                {priced > 0 ? (
                  <>
                    <ButtonLink href="#varta-finder">Find my battery</ButtonLink>
                    <ButtonLink href={whatsapp} variant="secondary" external>Ask on WhatsApp</ButtonLink>
                  </>
                ) : (
                  <>
                    <ButtonLink href="#varta-range">See the range</ButtonLink>
                    <ButtonLink href="/enquire?sector=GENERAL&message=Varta%20battery%20enquiry%3A%20" variant="secondary">Tell us your vehicle</ButtonLink>
                  </>
                )}
              </div>
            </div>
            <div className="lg:col-span-6 q-rise">
              <div className="bg-ink rounded-frame px-5 py-8 sm:px-8 sm:py-10">
                <Image src="/varta/range.webp" alt="Five Varta batteries: Black, Silver, Silver AGM and two Blue Dynamic models" width={1600} height={483} priority sizes="(min-width: 1024px) 45vw, 100vw" className="w-full h-auto" />
              </div>
              <p className="t-small text-ink-muted mt-3">Images: Varta Automotive catalogue.</p>
            </div>
          </Container>
        </Section>

        <FactStrip
          facts={
            priced > 0
              ? [
                  { k: "Genuine", v: "Varta, imported to order" },
                  { k: "Pay", v: "MTN MoMo, Airtel Money or card" },
                  { k: "Ready in", v: "About 1–2 weeks, we call you" },
                  { k: "Collect", v: "Our office, Lumumba Avenue" },
                ]
              : [
                  { k: "In the range", v: `${VARTA_FACTS.models} models` },
                  { k: "Capacity", v: `${VARTA_FACTS.minAh} to ${VARTA_FACTS.maxAh} Ah` },
                  { k: "Types", v: `${VARTA_FACTS.series} kinds of battery` },
                  { k: "Price", v: "Written quote" },
                ]
          }
        />

        {/* ══ Finder: the page's one question ═══════════════════════════════ */}
        {priced > 0 && (
          <Section tone="deep" id="varta-finder" aria-labelledby="varta-finder-title">
            <Container>
              <SectionHead id="varta-finder-title" label="Find my battery" title="Two taps to the right battery." body="Prices include VAT and are for collection from our office at Padre Pio House, Lumumba Avenue, Kampala. Each battery is imported to order and is usually ready in 1–2 weeks." className="mb-10 sm:mb-14" />
              <VartaFinder prices={prices} />
            </Container>
          </Section>
        )}

        {/* ══ Which type ════════════════════════════════════════════════════ */}
        <Section tone="paper" aria-labelledby="varta-types">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
            <div className="lg:col-span-4">
              <SectionHead id="varta-types" label="Which type" title="Match the battery to the vehicle." body="Descriptions below are Varta's own, from its Automotive catalogue." />
              <div className="mt-10 grid grid-cols-2 gap-3">
                <div className="bg-ink rounded-frame p-4 sm:p-5"><Image src="/varta/agm.webp" alt="Varta Silver Dynamic AGM battery" width={849} height={582} sizes="(min-width: 1024px) 16vw, 45vw" className="w-full h-auto" /></div>
                <div className="bg-ink rounded-frame p-4 sm:p-5 flex items-center"><Image src="/varta/efb.webp" alt="Varta Blue Dynamic EFB battery" width={616} height={528} sizes="(min-width: 1024px) 16vw, 45vw" className="w-full h-auto" /></div>
              </div>
            </div>
            <ul className="lg:col-span-8 border-t border-line-strong">
              {VARTA_SERIES.map((s) => (
                <li key={s.id} className="border-b border-line py-6 grid gap-2 md:grid-cols-12 md:gap-8">
                  <div className="md:col-span-4">
                    <p className="font-display text-[1.375rem] leading-tight text-ink">{s.name}</p>
                    <p className="t-small text-ink-muted mt-1">{s.tag}</p>
                  </div>
                  <p className="t-body text-ink-soft md:col-span-8">{s.body}</p>
                </li>
              ))}
            </ul>
          </Container>
        </Section>

        {/* ══ Range ═════════════════════════════════════════════════════════ */}
        <Section tone={priced > 0 ? "paper" : "deep"} rule={priced > 0} id="varta-range" aria-labelledby="varta-range-title">
          <Container>
            <SectionHead id="varta-range-title" label="The range" title={priced > 0 ? "The full range." : "Find a model and add it to your quote."} body={priced > 0 ? "Sizes and capacities are from the supplier's list. Prices include VAT and are for collection from our office at Padre Pio House, Lumumba Avenue, Kampala, usually 1–2 weeks after you order." : "Sizes and capacities are from the supplier's list. We confirm price, availability and delivery in your quote."} className="mb-10 sm:mb-14" />
            <VartaRange prices={prices} />
          </Container>
        </Section>

        {/* ══ Fitting rule ══════════════════════════════════════════════════ */}
        <Section tone="cream" aria-labelledby="varta-fit">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
            <div className="lg:col-span-5">
              <SectionHead id="varta-fit" label="Before you replace" title="Like for like, or an upgrade." />
            </div>
            <ul className="lg:col-span-7 space-y-6">
              {VARTA_FITTING_RULES.map((r) => (
                <li key={r} className="t-body text-ink-soft border-l border-line-strong pl-6">{r}</li>
              ))}
            </ul>
          </Container>
        </Section>

        {/* ══ How it works ══════════════════════════════════════════════════ */}
        <Section tone="paper" aria-labelledby="varta-how">
          <Container>
            <SectionHead id="varta-how" label="How it works" title={priced > 0 ? "Three steps." : "Three steps, no checkout."} className="mb-10 sm:mb-14" />
            <ol className="grid gap-px bg-line md:grid-cols-3 border border-line">
              {[
                ...(priced > 0
                  ? [["You choose", "Pick models and quantities above, or tell us the vehicle."], ["You pay or ask", "Pay online where a price is shown, or send your list for a written quote."], ["We import, you collect", "We order your battery in, usually 1–2 weeks, and call you to collect it at our office on Lumumba Avenue."]]
                  : [["You choose", "Pick models and quantities above, or tell us the vehicle."], ["We quote", "We reply in writing with price, availability and delivery."], ["You decide", "You approve the quote before anything is ordered."]]),
              ].map(([t, b], i) => (
                <li key={t} className="bg-paper p-6 sm:p-8">
                  <p className="t-label text-ink-muted">Step {i + 1}</p>
                  <p className="font-display text-[1.5rem] leading-tight text-ink mt-3">{t}</p>
                  <p className="t-body text-ink-soft mt-3">{b}</p>
                </li>
              ))}
            </ol>
          </Container>
        </Section>

        {/* ══ Questions ═════════════════════════════════════════════════════ */}
        <Section tone="paper" rule aria-labelledby="varta-faq">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
            <div className="lg:col-span-4">
              <SectionHead id="varta-faq" label="Questions" title="Good to know." />
            </div>
            <div className="lg:col-span-8">
              <Faq items={VARTA_FAQ} />
            </div>
          </Container>
        </Section>

        <ContactBand
          title={priced > 0 ? "Not sure which battery?" : "Need batteries for a workshop or fleet?"}
          body={priced > 0 ? "Send a photo of your old battery on WhatsApp, or call. A person answers. Garages and fleets get a trade quote." : "Send us the models or the vehicles. We reply with a written quote."}
          briefLabel={priced > 0 ? "Find my battery" : "Request a quote"}
          briefHref={priced > 0 ? "/products/varta-batteries#varta-finder" : "/enquire?sector=GENERAL&message=Varta%20battery%20enquiry%3A%20"}
          labels={{ call: "Call", email: "Email", visit: "Visit", whatsapp: "WhatsApp" }}
        />
      </main>
      <Footer />
    </>
  );
}
