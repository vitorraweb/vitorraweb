/* ─── Feature flags ───────────────────────────────────────────────────────
   Central, dependency-free switches for launch gating. Importable from both
   server and client components (no runtime, just constants).

   COFFEE_SHOP_ENABLED — the coffee retail store (browse → cart → checkout).
   Held OFF until real retail prices are confirmed by the business. While off:
     • /shop shows a premium "retail launching soon" page → enquiry form
     • /shop/[slug], /shop/cart, /shop/checkout redirect to /shop
     • the "Coffee Shop" nav link and cart icon are hidden
     • coffee product-page "Shop now" CTAs soften to "Enquire"
   Flip to `true` (one line) the day prices land — all the e-commerce code is
   left intact, nothing is deleted.                                          */
export const COFFEE_SHOP_ENABLED = false;

/* ONLINE_PAYMENTS_ENABLED — whether to offer "pay online" (Flutterwave: cards +
   MTN/Airtel mobile money) anywhere a customer can be charged (FET reservations
   now; coffee checkout / invoices / installments as they come online).
   Driven by an env var so it can be switched the day the live Flutterwave account
   is ready, without a code change — set NEXT_PUBLIC_ONLINE_PAYMENTS=true on Vercel.
   While off: FET reservations stay "reserve, pay offline" exactly as before, and
   no payment buttons appear. The backend PAYMENT_DRIVER must be set to
   "flutterwave" in tandem (this flag only controls what the customer is offered). */
export const ONLINE_PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_ONLINE_PAYMENTS === "true";

/* CARD_PAYMENTS_ENABLED — card on Flutterwave's hosted page. Off until
   Flutterwave activates card on our live account (audit 11 Dec 2026: a
   card-only link in UGX showed mobile money only, and in USD "No Payment
   method available"). Turn on with NEXT_PUBLIC_CARD_PAYMENTS=on on Vercel,
   together with PAYMENT_CARD_ENABLED=true on the server. */
export const CARD_PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_CARD_PAYMENTS === "on";
/** How customers can pay, in words, everywhere on the site. */
export const PAY_METHODS = CARD_PAYMENTS_ENABLED ? "MTN MoMo, Airtel Money or card" : "MTN MoMo or Airtel Money";

/* TURNSTILE_SITE_KEY — Cloudflare Turnstile site key for the public-form bot
   check (enquiry, contact, newsletter, supplier, careers). Free, privacy-
   friendly. Default-off: when this env var is unset the widget renders nothing
   and the forms submit exactly as before (the backend skips verification too).
   Set NEXT_PUBLIC_TURNSTILE_SITE_KEY on Vercel + TURNSTILE_SECRET_KEY on the
   backend to switch it on.                                                    */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const TURNSTILE_ENABLED = TURNSTILE_SITE_KEY.length > 0;

/* SWAHILI_ENABLED — shows the language switcher and exposes the Swahili (/sw)
   experience. Swahili copy falls back to English for any untranslated key, so
   the site never breaks; this flag simply controls whether visitors are
   offered the switch. Independent of COFFEE_SHOP_ENABLED.                      */
export const SWAHILI_ENABLED = true;

/* VARTA — the Varta battery range (introduced December 2026, supply from 5 Jan 2027).
   NEXT_PUBLIC_VARTA is read at build time on Vercel:
     off      (default) /products/varta-batteries returns 404 and nothing links to it
     preview  the page works for review, is marked noindex and is NOT linked or in the sitemap
     live     the page is linked from the menu and footer, listed in the sitemap and indexable
   Go live only after the Director approves and written permission to use the Varta name
   and photographs is held.                                                          */
export type VartaMode = "off" | "preview" | "live";
const _varta = process.env.NEXT_PUBLIC_VARTA;
export const VARTA_MODE: VartaMode = _varta === "live" || _varta === "preview" ? _varta : "off";
export const VARTA_ENABLED = VARTA_MODE !== "off";
export const VARTA_LIVE = VARTA_MODE === "live";

/* DIGITAL SALES — the "website that sells by itself" plan (planning/11, Dec 2026).
   NEXT_PUBLIC_DIGITAL_SALES is read at build time on Vercel:
     off      (default) the site is exactly as before
     preview  /products/fuel-eco-tech/buy works (noindex) and the site is focused:
              coffee and logistics leave the menu, home page, footer and sitemap
              (their pages stay reachable by direct link, marked noindex)
     live     as preview, and the buy page is indexable
   Going live needs the Director's approval.                                   */
export type DigitalSalesMode = "off" | "preview" | "live";
const _ds = process.env.NEXT_PUBLIC_DIGITAL_SALES;
export const DIGITAL_SALES_MODE: DigitalSalesMode = _ds === "live" || _ds === "preview" ? _ds : "off";
export const DIGITAL_SALES_ENABLED = DIGITAL_SALES_MODE !== "off";
export const DIGITAL_SALES_LIVE = DIGITAL_SALES_MODE === "live";
/** Coffee and logistics are parked while the site focuses on selling FET and Varta. */
export const PARKED_BUSINESSES: readonly string[] = DIGITAL_SALES_ENABLED ? ["coffee", "logistics"] : [];
export const isParked = (key: string) => PARKED_BUSINESSES.includes(key);

/* FET GUARANTEE — the 30-day fuel-saving guarantee (planning/12 §3). A public
   money-back promise. Switched on provisionally by John Oluwaseyi on
   9 Dec 2026, pending the Director's sign-off of the wording and the refund
   budget. On unless NEXT_PUBLIC_FET_GUARANTEE=off, so it can be withdrawn
   with one Vercel setting and a redeploy.                                     */
export const FET_GUARANTEE_ENABLED = process.env.NEXT_PUBLIC_FET_GUARANTEE !== "off";
export const FET_GUARANTEE_TEXT =
  "If your fuel use has not fallen by at least 5% after 30 days, measured with a fuel log we set up with you at fitting, we remove the device and refund the price in full. One claim per vehicle, up to 3 vehicles per customer.";
