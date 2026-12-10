# 13 · Digital marketing plan: getting buyers to vitorra.org

*Written by IT, 10 Dec 2026, for Marketing (Thurayya, Sarah), Finance (Joseph) and the Director. Budget figures are for Finance and the Director to set; nothing here commits spend.*

## The idea in one line

The website now sells by itself (FET with a UGX 200,000 deposit or 3 monthly instalments; 82 Varta batteries). Marketing's job is to send the right people to it, and the site's job is to tell the ad platforms who bought, so they find more people like them.

## 1. What the website already does to turn a visit into a sale

These are the patterns Starlink, Tesla, Apple, Jumia and MTN use, applied honestly (no fake countdowns, fake stock or fake reviews).

| Pattern | Who does it | On vitorra.org |
|---|---|---|
| One question, instant price | Starlink, Tesla | Hero: "What do you drive?" → fitted price and Buy button; "Car battery" tab → size → price → Buy |
| Price shown as small monthly amounts | MTN Pay Mpola Mpola, Jumia | "or UGX 200,000 today, then 3 × UGX 563,667" under the price |
| Running-cost saving next to the price | Tesla ("est. fuel savings") | Hero: tap your monthly fuel spend → "Save about UGX 83,000 a month · pays for itself in about 23 months" (13.9% test figure, labelled) |
| Risk reversal | Apple returns, Jumia | Refundable deposit; 30-day fuel-saving guarantee (provisional, see planning/12 §3) |
| Pay the way people pay | MTN, Airtel | MTN MoMo, Airtel Money or card, named on every Buy button |
| A person one tap away | Jumia "Call to order", Chloride Exide | Phone in the header; WhatsApp and Call on every page and in the phone bottom bar |
| Real stock | Apple, Jumia | "In stock in Kampala" from the stock book; never invented |
| Refer a friend | Uber, Bolt | After paying: "Give UGX 100,000, get UGX 100,000" share on WhatsApp; the link fills the friend's referral box |
| Follow-up of unfinished orders | Every shop | Email reminder for orders started but not paid (every 15 minutes, once per order) |
| Reviews | Jumia, Google | Asked after delivery; shown once 5 approved ones exist |

## 2. Measurement (built; needs two settings from Marketing)

The site reports these moments to Google Ads, Meta (Facebook/Instagram) and PostHog:

- **Lead**: enquiry, Buyer's Pack, order placed (FET or Varta)
- **Call / WhatsApp tap**
- **Purchase**: a payment the gateway confirmed (new, 10 Dec 2026), with its value

To switch on, in Vercel (Settings → Environment Variables), then redeploy:

1. `NEXT_PUBLIC_GOOGLE_ADS_LABEL_PURCHASE`: create a "Purchase" conversion action in Google Ads (Goals → Conversions → Website) and paste its label.
2. `NEXT_PUBLIC_META_PIXEL_ID`: the pixel ID from Meta Events Manager (only if not set already). The pixel loads only after a visitor accepts cookies.

Then in Google Ads, make **Purchase** the primary goal for FET and Varta campaigns and keep Lead and Call as secondary. Ads then optimise for buyers, not form-fillers.

## 3. Channels, in the order to start them

| # | Channel | Why | What to run | Landing page |
|---|---|---|---|---|
| 1 | **Google Search** | People already searching "car battery Kampala", "save fuel", "Varta battery price" | Two campaigns: Varta (battery sizes, brand, "battery price Kampala"), FET (fuel saving, fleet fuel cost). Call extensions on. | `/products/varta-batteries#varta-finder`, `/products/fuel-eco-tech/buy` |
| 2 | **Google Business Profile** | Free; shows on Maps for "battery shop near me" | Verify the Lumumba Avenue office, add products with prices, photos, WhatsApp, opening hours; ask every buyer for a Google review | vitorra.org |
| 3 | **Meta (Facebook + Instagram)** | Taxi, boda and fleet owners are here | Short videos: the fitting (`fet-install.mp4`), the German result, "UGX 200,000 today". Retarget visitors who opened the buy page but did not pay. | `/?utm_source=facebook…` |
| 4 | **WhatsApp Business** | How Ugandans buy | Business profile with catalogue (FET 4 tiers, top 8 batteries), quick replies with the buy link, broadcast only to people who opted in at checkout | buy links |
| 5 | **TikTok** | Cheapest reach for drivers under 35 | Before/after fuel-cost stories from real customers (with written consent) | `/` |
| 6 | **Fleet outreach** | Biggest orders | Existing Prospects + campaign emails in the console; offer the Buyer's Pack | `/products/fuel-eco-tech` |
| 7 | **Partners** | Trust at street level | Garages and taxi stage leaders get a referral link (the order-reference link works for anyone) | buy links |

**Every link in an ad must carry UTM tags** (`utm_source`, `utm_medium`, `utm_campaign`). The site already records them on each order, so the console shows which campaign produced each sale.

## 4. Content (weekly)

- 1 blog article a week (the `/blog-post` routine exists), linked from ads and WhatsApp.
- 3 short videos a week: a fitting, a customer saving, a battery size explainer.
- 1 Swahili/Luganda-friendly post a week. Keep Luganda to a phrase or a product name, as the big Ugandan brands do (research in planning/11a).

## 5. What we will not do

- Fake countdown timers, fake "only 2 left", invented reviews or invented savings.
- Promise fuel savings beyond the test figure with its source.
- Message anyone on WhatsApp or SMS who did not opt in.

## 6. Weekly numbers to watch (console: Insights → Website and Executive report)

Visits → buy-page visits → orders placed → orders paid; cost per paid order by campaign; unpaid orders reminded and recovered; referrals used.

## 7. Decisions needed

| Decision | Who | Default if no answer |
|---|---|---|
| Monthly ad budget split (Google / Meta / TikTok) | Director, Finance | Start Google Search only, small daily budget, review after 2 weeks |
| Create the Google Ads Purchase action and set the label | Marketing | Purchases still go to PostHog and Meta |
| Meta pixel ID (if not set) | Marketing | No Facebook/Instagram optimisation |
| Customer video consent form | Marketing, Operations | No customer faces or plates in ads |
| Guarantee sign-off and refund budget | Director, Finance | Guarantee stays on provisionally (planning/12 §3) |
