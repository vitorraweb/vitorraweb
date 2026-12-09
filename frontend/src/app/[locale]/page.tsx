import type { Metadata } from "next";
import Image from "next/image";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { QuickAnswers, quickAnswers } from "@/components/sections/QuickAnswers";
import { localeAlternates, faqPage, ldJson } from "@/lib/seo";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import {
  Section, Container, Label, Heading, Text, TextLink,
} from "@/components/system";
import { ContactBand, CredentialGroups } from "@/components/system/blocks";
import { ImageBand, Picture } from "@/components/system/imagery";
import { CircleLink } from "@/components/system/CircleLink";
import { StatementHero } from "@/components/sections/StatementHero";
import { ProofCarousel } from "@/components/sections/ProofCarousel";
import { CredentialStrip } from "@/components/sections/CredentialStrip";
import { EvidenceStory } from "@/components/sections/EvidenceStory";
import { BusinessDoors } from "@/components/system/doors";
import { getBlogPosts, getSpotlight, getVartaPrices, getReviews } from "@/lib/api";
import { SpotlightBar } from "@/components/sections/SpotlightBar";
import { COMPANY_REG_NO } from "@/lib/constants";
import { DIGITAL_SALES_ENABLED, VARTA_ENABLED, isParked } from "@/lib/config";
import { ShopHome } from "@/components/sections/ShopHome";
import { getFetAvailability } from "@/lib/fet-availability";
import type { BlogPost } from "@/types";

/* ─── Homepage — Quiet Authority ──────────────────────────────────────────────
   Rebuilt October 2026. The old page ran nine sections on one formula — a gold
   eyebrow, a headline split black-then-gold, a fade-in, a rounded card — over
   aurora glows and film grain, behind an auto-rotating hero. It read as a
   premium template rather than a company.

   This page has one job per section, in the order a buyer needs them:
     1. Who we are — a stable statement, over our real head office.
     2. Four doors — each business, and the one thing a client does next.
     3. The evidence — the measured FET result, stated with its limits.
     4. Credentials — separated by what each one actually covers.
     5. The company — registration, people, address.
     6. News — real launch photography until posts are published.
     7. Contact — a brief, a call or a message, no detour.

   Only real photographs appear, each captioned.                              */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });
  return { title: { absolute: t("title") }, description: t("description"), alternates: localeAlternates(locale, "") };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  // Language from the URL, so the page is built ahead and cached.
  setRequestLocale((await params).locale);
  const t = await getTranslations("homeQA");
  const alt = await getTranslations("imageAlt");
  const bn = await getTranslations("banners");
  const tp = await getTranslations("products");
  const vt = await getTranslations("visuals");
  const locale = await getLocale();
  const spotlight = await getSpotlight("home", locale);
  // The shop front (digital-sales switch): live stock, Varta prices, real reviews.
  const [availability, vartaPrices, reviews] = DIGITAL_SALES_ENABLED
    ? await Promise.all([getFetAvailability(), VARTA_ENABLED ? getVartaPrices() : Promise.resolve({}), getReviews("FET")])
    : [null, {}, { count: 0, average: null, reviews: [] }];

  let posts: BlogPost[] = [];
  try {
    posts = (await getBlogPosts(1, locale)).data.slice(0, 3);
  } catch {
    posts = []; // backend unreachable — the news block falls back to press photos
  }

  const evidenceRows: [string, string][] = [
    [t("evidenceRowBefore"), `11.52 ${t("evidenceUnit")}`],
    [t("evidenceRowAfter"), `9.92 ${t("evidenceUnit")}`],
    [t("evidenceRowNoise"), "± 3–5%"],
  ];

  const credentials = [
    {
      group: t("credGroupProduct"),
      items: [
        { name: "CTI GmbH", what: t("credCti") },
        { name: "AVL Technologies", what: t("credAvl") },
        { name: "qm-solutions GmbH", what: t("credQm") },
      ],
    },
    {
      group: t("credGroupCompany"),
      items: [
        { name: "ISO 9001:2015", what: t("credIso9001") },
        { name: "ISO 14001:2015", what: t("credIso14001") },
        { name: "ISO 27001", what: t("credIso27001") },
        { name: "Zurich Insurance", what: t("credZurich") },
      ],
    },
  ];

  /* Until the team publishes articles, the news row shows real launch and
     field photography rather than invented headlines. */
  const fallbackNews = [
    { tag: t("newsLaunchTag"), title: t("newsLaunchTitle"), caption: t("newsLaunchCaption"), image: "/press/launch-team.jpg", href: "/products/fuel-eco-tech", external: false },
    {
      tag: t("newsPressTag"), title: t("newsPressTitle"), caption: t("newsPressCaption"), image: "/photos/launch-presenters.jpg",
      href: "https://www.ugnewsline.com/german-fuel-saving-technology-launches-in-uganda-as-motorists-seek-relief-from-rising-fuel-costs/",
      external: true,
    },
    { tag: t("newsFieldTag"), title: t("newsFieldTitle"), caption: t("newsFieldCaption"), image: "/products/fet/field-in-hand.jpg", href: "/products/fuel-eco-tech", external: false },
  ];

  const dateFmt = new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <Header />
      <main id="main" className="flex-1 bg-paper">
        <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(faqPage(await quickAnswers("home")))} />

        {DIGITAL_SALES_ENABLED ? (
          <>
            <ShopHome availability={availability} vartaPrices={vartaPrices} reviews={reviews} />
            <SpotlightBar spotlight={spotlight} />
          </>
        ) : (
          <>
          {/* ══ 1 · Opening ═══════════════════════════════════════════════════ */}
          <StatementHero
            image="/images/stock/kampala-skyline.jpg"
            alt={alt("kampala")}
            label={t("openLabel")}
            lines={[t("openTitle1"), t("openTitle2")]}
            lead={t("openLead")}
            cta={{ label: t("openCta"), href: "/enquire" }}
            secondary={{ label: t("openSecondary"), href: "/about" }}
            credit={t("heroCredit")}
            scrollCue={t("scrollCue")}
          />
          <SpotlightBar spotlight={spotlight} />
          <CredentialStrip label={vt("stripLabel")} linkLabel={vt("stripLink")} />

          {/* ══ 2 · Four doors — each shows the photograph its page opens on ═ */}
          <Section tone="paper" aria-labelledby="doors-heading">
            <h2 id="doors-heading" className="sr-only">{t("doorsHeading")}</h2>
            <Container>
              <BusinessDoors />
            </Container>
          </Section>

          <ImageBand image="/photos/process-road.jpg" alt={alt("openRoad")} statement={t("bandStatement")} />
          </>
        )}

        {/* ══ 3 · Evidence — a pinned chapter: the device turns and opens as
               the measured result builds up beside it. Shop mode shows the
               same result as one compact band inside ShopHome instead. ══════ */}
        {!DIGITAL_SALES_ENABLED && (
        <EvidenceStory
          label={t("evidenceLabel")}
          before={{ k: t("evidenceRowBefore"), v: "11.52" }}
          after={{ k: t("evidenceRowAfter"), v: "9.92" }}
          unit={t("evidenceUnit")}
          noise={{ k: evidenceRows[2][0], v: evidenceRows[2][1] }}
          figureCaption={t("evidenceFigureCaption")}
          source={t("evidenceSource")}
          honest={t("evidenceHonest")}
          illustration={t("deviceIllustration")}
          deviceAlt={t("deviceAlt")}
          links={[
            { label: t("evidenceLinkCalc"), href: "/products/fuel-eco-tech#fet-calculator" },
            { label: t("evidenceLinkProduct"), href: "/products/fuel-eco-tech" },
          ]}
        />
        )}

        {/* Shop mode: credentials, the four-business carousel and the company
            story give way to buyer content (trust strip and FAQ in ShopHome). */}
        {!DIGITAL_SALES_ENABLED && (
          <>
        {/* ══ 4 · Credentials, separated ════════════════════════════════════ */}
        <Section tone="cream" aria-labelledby="cred-heading">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16">
            <div className="lg:col-span-4">
              <Label className="mb-6">{t("credLabel")}</Label>
              <Heading id="cred-heading" size="h2" className="text-ink">{t("credTitle")}</Heading>
              <Text className="mt-6">{t("credBody")}</Text>
              <div className="mt-8">
                <TextLink href="/trust/certifications">{t("credCta")}</TextLink>
              </div>
            </div>
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 md:gap-10 lg:border-l lg:border-line-strong lg:pl-16">
              <div className="md:col-span-2">
                <CredentialGroups groups={credentials.map((g) => ({ title: g.group, items: g.items }))} />
              </div>
              <Text size="small" muted className="md:col-span-2 -mt-4">{t("credNote")}</Text>
            </div>
          </Container>
        </Section>

        {/* ══ 4b · Proof — one designed fact per business ═══════════════════ */}
        <ProofCarousel
          label={bn("proofLabel")}
          title={bn("proofTitle")}
          swipeHint={bn("swipeMore")}
          slides={[
            { src: "/banners/proof-fet.webp", alt: bn("proofFetAlt"), href: "/products/fuel-eco-tech", name: tp("fet.name") },
            { src: "/banners/proof-seal.webp", alt: bn("proofSealAlt"), href: "/products/seal-wound-spray", name: tp("seal.name") },
            { src: "/banners/proof-coffee.webp", alt: bn("proofCoffeeAlt"), href: "/products/coffee", name: tp("coffee.name") },
            { src: "/banners/proof-logistics.webp", alt: bn("proofLogisticsAlt"), href: "/products/logistics", name: tp("logistics.name") },
          ].filter((s) => !isParked(s.href.split("/").pop() ?? ""))}
        />

        {/* ══ 5 · The company ═══════════════════════════════════════════════ */}
        <Section tone="sage" aria-labelledby="company-heading">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 lg:order-2">
              <Picture src="/photos/company-B-reception.jpg" alt={alt("reception")} ratio="4/3" grade={false} sizes="(min-width: 1024px) 45vw, 100vw" />
            </div>
            <div className="lg:col-span-5 lg:order-1">
              <Label className="mb-6">{t("companyLabel")}</Label>
              <Heading id="company-heading" size="h2" className="text-ink">{t("companyTitle")}</Heading>
              <Text className="mt-6 max-w-[34rem]">{t("companyBody", { reg: COMPANY_REG_NO })}</Text>
              <div className="mt-10">
                <CircleLink href="/about">{t("companyCta")}</CircleLink>
              </div>
            </div>
          </Container>
        </Section>

          </>
        )}

        {/* ══ 6 · News (company mode only: buyers came to buy) ═══════════════ */}
        {!DIGITAL_SALES_ENABLED && (
        <Section tone="paper" aria-labelledby="news-heading">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-6 mb-10 sm:mb-12">
              <div>
                <Label className="mb-6">{t("newsLabel")}</Label>
                <Heading id="news-heading" size="h2" className="text-ink">{t("newsTitle")}</Heading>
              </div>
              <TextLink href="/blog">{t("newsAll")}</TextLink>
            </div>

            {posts.length > 0 ? (
              <ol className="border-t border-line-strong">
                {posts.map((p) => (
                  <li key={p.id} className="border-b border-line">
                    <Link href={`/blog/${p.slug}`} className="group grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-8 py-7">
                      <time dateTime={p.published_at} className="t-small text-ink-muted md:col-span-3 font-numeric">
                        {dateFmt.format(new Date(p.published_at))}
                      </time>
                      <span className="md:col-span-8">
                        <span className="t-h3 block text-ink group-hover:text-gold-ink transition-colors">{p.title}</span>
                        {p.excerpt && <span className="t-small block text-ink-muted mt-2 max-w-[42rem]">{p.excerpt}</span>}
                      </span>
                      <ArrowUpRight aria-hidden="true" className="hidden md:block md:col-span-1 justify-self-end h-4 w-4 text-ink-muted mt-2" />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
                {fallbackNews.map((n) => {
                  const body = (
                    <>
                      <div className="relative overflow-hidden rounded-frame bg-paper-deep q-unveil q-zoom" style={{ aspectRatio: "4/3" }}>
                        <div className="q-inner absolute inset-0"><Image
                          src={n.image}
                          alt={n.caption}
                          fill
                          sizes="(min-width: 768px) 30vw, 100vw"
                          className="object-cover"
                        /></div>
                      </div>
                      <p className="t-label text-ink-muted mt-5">{n.tag}</p>
                      <p className="t-h3 text-ink mt-2 group-hover:text-gold-ink transition-colors">{n.title}</p>
                    </>
                  );
                  return (
                    <li key={n.title}>
                      {n.external ? (
                        <a href={n.href} target="_blank" rel="noopener noreferrer" className="group block">{body}</a>
                      ) : (
                        <Link href={n.href} className="group block">{body}</Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Container>
        </Section>
        )}

        {!DIGITAL_SALES_ENABLED && <QuickAnswers page="home" />}

        {/* ══ 7 · Contact (shop mode closes inside ShopHome) ═════════════════ */}
        {!DIGITAL_SALES_ENABLED && (
        <ContactBand
          title={DIGITAL_SALES_ENABLED ? "Ready to spend less on fuel?" : t("closeTitle")}
          body={DIGITAL_SALES_ENABLED ? "Buy online in a few minutes, or call or WhatsApp to order. A real person answers." : t("closeBody")}
          briefLabel={DIGITAL_SALES_ENABLED ? "Buy online" : t("closeBrief")}
          {...(DIGITAL_SALES_ENABLED ? { briefHref: "/products/fuel-eco-tech/buy" } : {})}
          labels={{ call: t("closeCall"), email: t("closeEmail"), visit: t("closeVisit"), whatsapp: t("closeWhatsApp") }}
        />
        )}
      </main>
      <Footer />
    </>
  );
}
