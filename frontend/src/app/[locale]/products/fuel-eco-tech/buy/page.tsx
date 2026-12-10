import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Section, Container, Heading, Text } from "@/components/system";
import { FetBuy } from "@/components/sections/FetBuy";
import { getFetAvailability } from "@/lib/fet-availability";
import { DIGITAL_SALES_ENABLED, DIGITAL_SALES_LIVE, VARTA_ENABLED } from "@/lib/config";
import { isChristmas } from "@/lib/season";
import { FestiveRibbon } from "@/components/season/Festive";
import { localeAlternates } from "@/lib/seo";

/* ─── Buy Fuel Eco Tech online ────────────────────────────────────────────────
   The self-serve checkout from planning/11: vehicle → installed price → fitting
   day → deposit or full payment. Behind NEXT_PUBLIC_DIGITAL_SALES (lib/config):
   off = 404, preview = works and noindex, live = indexable.                  */

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Buy Fuel Eco Tech online, fitted in Kampala",
    description: "Choose your vehicle, see the installed price, book your fitting day and pay a refundable deposit with MTN MoMo, Airtel Money or card.",
    alternates: localeAlternates(locale, "/products/fuel-eco-tech/buy"),
    robots: DIGITAL_SALES_LIVE ? undefined : { index: false, follow: false },
  };
}

export default async function FetBuyPage({ params }: { params: Promise<{ locale: string }> }) {
  if (!DIGITAL_SALES_ENABLED) notFound();
  setRequestLocale((await params).locale);
  const availability = await getFetAvailability();

  return (
    <>
      <Header />
      <main id="main" className="flex-1 bg-paper-deep pt-16 lg:pt-[6.25rem]">
        {isChristmas() && <FestiveRibbon deposit={availability?.deposit_ugx ?? 0} months={availability?.pay_in_parts_months ?? 0} varta={VARTA_ENABLED} />}
        <Section tone="deep" className="!pt-12 lg:!pt-16" aria-labelledby="buy-title">
          <Container>
            <div className="max-w-[44rem] mb-12 lg:mb-16">
              <Heading as="h1" size="h1" id="buy-title" className="text-ink">Fuel Eco Tech, fitted for your vehicle.</Heading>
              <Text size="lead" className="mt-5">
                One price, fitting included. Book your day and pay a refundable deposit with MTN MoMo, Airtel Money or card. Prefer to talk? Call or WhatsApp to order.
              </Text>
              <p className="t-small text-ink-muted mt-4">
                In an independent test on a VW T5 van (CTI GmbH, Germany, 2025), fuel use fell 13.9%. Results vary with the vehicle and how it is driven.
              </p>
            </div>
            <Suspense>
              <FetBuy availability={availability} />
            </Suspense>
          </Container>
        </Section>
      </main>
      <Footer />
    </>
  );
}
