import { Hanken_Grotesk } from "next/font/google";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import "@/app/globals.css";
import { CookieBanner } from "@/components/ui/cookie-banner";
import { CONSENT_HEAD_SCRIPT } from "@/lib/cookies";
import { CartProvider } from "@/lib/cart";
import { Toaster } from "@/components/ui/sonner";
import { AttributionCapture } from "@/components/AttributionCapture";
import { GoogleTag } from "@/components/GoogleTag";
import { MetaPixel } from "@/components/MetaPixel";
import { PostHogAnalytics } from "@/components/PostHogAnalytics";

/* ── Type — one family (December 2026) ────────────────────────────────────────
   Hanken Grotesk for headings and text alike: headings heavier (600) and
   tighter, the confident, plain voice of the sites that sell online (Starlink,
   Tesla), instead of the Fraunces luxury serif used Oct–Dec 2026. One family
   means one font download, which matters on Ugandan mobile data, and one
   voice from headline to price. The old variable names stay (--font-playfair
   now points at the same family, see globals.css) so nothing else changes.
   To restore the serif: re-add Fraunces here as --font-playfair and point
   --font-display back at it. Brand designer to see before/after.          */
const hanken = Hanken_Grotesk({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});


/* The <html> document both root layouts share. The public site has its own
   root layout so its pages can be built ahead and served from Vercel's edge
   cache (a root layout that read the visitor's language from the request made
   every page render on every visit, 0.6 to 1.7 s before the first byte). */
export function RootDocument({
  locale,
  messages,
  children,
}: {
  locale: string;
  messages: AbstractIntlMessages;
  children: React.ReactNode;
}) {
  return (
    <html
      lang={locale}
      className={`${hanken.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: CONSENT_HEAD_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CartProvider>
            {children}
            <AttributionCapture />
            <GoogleTag />
            <MetaPixel />
            <PostHogAnalytics />
            <CookieBanner />
            <Toaster position="bottom-right" />
          </CartProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
