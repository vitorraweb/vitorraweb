# Digital sales plan: a website that sells by itself (draft, 8 Dec 2026)

**Why:** face-to-face FET sales are slow. The Director wants a curious visitor to be able to choose, trust and pay on the website before a salesperson calls, the way Starlink sells. Coffee and logistics are parked so the site reads as one focused shop: **FET first, Varta batteries second.**

Research behind this: `planning/11a-ecommerce-research.md` (Starlink, Tesla, Jumia, Halfords, Blackcircles, M-KOPA, Baymard, with sources). Varta prices: the confidential pricing workbook, which is kept out of the repo.

## What the best sellers do that we don't yet
1. **One input → one price → one date.** Starlink: address → price → delivery date. For us: *your vehicle* → FET model → installed price → earliest fitting day.
2. **Book the fitting inside checkout** (place, day, time), like Blackcircles and Halfords.
3. **A small refundable deposit by MTN/Airtel mobile money, the balance paid when fitted.** This matches how Ugandans like to pay, without the cancellations that cash-on-delivery brings.
4. **Pay in parts online.** Starlink Kenya and M-KOPA prove it. Our console already has instalment plans.
5. **Honest proof, not hype:** the signed CTI test, real Kampala fleet results with consent, reviews. No fake timers, fake stock or fake reviews.
6. **Follow up unfinished checkouts by WhatsApp/SMS/email**, only with the customer's opt-in (Data Protection Act 2019).

## Phases

| Phase | What customers get | Effort | Needs approval from |
|---|---|---|---|
| **1. Focus the site** | Coffee and logistics come off the menu, home page and footer. Their pages stay reachable by direct link but are hidden from search. The home page leads with FET, then Varta. | 1 day | Director: confirm parking both |
| **2. FET "Buy online"** | One page: pick vehicle type → model and installed price → choose fitting day and place → pay a refundable deposit or the full price by mobile money/card → instant confirmation + WhatsApp. Guest checkout, no account. Live stock shown honestly. | 4–5 days | Finance: deposit amount and refund rule. Operations: fitting days and places per week |
| **3. Varta shop** | Battery finder (by battery size / old battery code; by vehicle later), prices on every card, add to basket, pay online or request a trade quote; collect ex-works at our Kampala store, delivery quoted separately; money off for the old battery if Operations agrees. | 4–5 days | Finance + Director: approved prices from the pricing workbook; full EADL price list; brand permission on file |
| **4. Trust and follow-up** | Reviews and fleet results (with written consent), WhatsApp help button with reply hours, opt-in checkout reminders, referral reward. | 3–4 days | Marketing: who answers WhatsApp; consent wording |
| **5. Pay in parts + guarantee** | Deposit plus 3–6 monthly mobile-money payments online; a measured-trial guarantee if Finance designs one. | 4–6 days | Finance + Director: terms, refund budget |
| **6. Clean data in the console** | Every online order, deposit, fitting booking and abandoned checkout lands in one place with its channel (ad, search, WhatsApp). Duplicate leads merged, test data cleared, a weekly "website sales" line in the CEO report. | 2–3 days | Operations: what "clean" must mean for them |

Phases 1, 2 and 6 can start now. Phase 3 waits on prices. Phase 5 waits on Finance policy.

## Rules we keep
- No price, guarantee, delivery time or saving claim without an approved source. "13.9%" always appears with its test context (VW T5, CTI GmbH, 2025).
- Supplier cost prices never go on the website or into the code.
- Online payment stays behind its existing switch until Finance confirms the live payment account works end to end.
- Every change goes to a private preview first; going live needs the Director's approval.

## Built so far (8 Dec 2026, private preview, not committed)
- **Phase 1:** `NEXT_PUBLIC_DIGITAL_SALES=preview|live` parks coffee and logistics (menu, footer, home doors and proof carousel, sitemap; their pages noindex but reachable).
- **Phase 2:** `/products/fuel-eco-tech/buy`: vehicle → installed price → fitting day (Mon–Sat, next 12 days) and place → details → refundable deposit or full price → Flutterwave. Deposit per device from backend `FET_DEPOSIT_UGX` (default 200,000, shown via `/fet/availability`). Deposit = a two-part instalment plan (deposit now, balance at fitting); `/orders/{ref}/pay` charges the next part owing. Order page shows "Deposit received" and the balance. FET pricing cards say "Buy online" when the switch is on.
- **Phase 6 (first part):** every website order also creates an FET lead with its channel (Meta ads, Google Ads, search, WhatsApp…), so it appears in the console's channel reports; Orders shows "Came from" and "Campaign".
- Tests: `FetOnlineBuyTest` (9); full backend suite 679 passing.

## Built next (8 Dec 2026, not yet deployed)
- **Phase 3, Varta shop:** 115 product records (`VartaRangeSeeder`, specs only, no prices). Finance enters each approved price (UGX, VAT incl.) in Admin → Products; only priced models show a price and "Buy now", all others "Price on quote". Guest checkout `POST /varta/orders` re-prices on the server; collection ex-works Kampala, or delivery quoted separately. Order = FET-style lead with channel, customer email, team email + Teams alert.
- **Phase 4 (part):** WhatsApp help links on the buy page (phones and laptops); `orders:remind-unpaid` emails a customer once, 1–24 h after an unpaid website order (needs the server's scheduler cron fixed to PHP 8.3, see PROGRESS). Phone contact dock steps aside on the buy page and while the Varta basket shows.
- **Phase 5 (mechanics, off):** `FET_PAY_IN_PARTS_MONTHS` (default 0). When Finance sets e.g. 3: deposit now, balance in equal monthly payments from a month after fitting, on the existing instalment plans.
- Tests: `VartaShopTest` (6), 3 more in `FetOnlineBuyTest`; backend suite 688 passing.

## Still needs a decision, not code
- **Guarantee** (draft for Finance): "Measured 30-day trial: we record your fuel use for two weeks before fitting and 30 days after. If the saving is below X%, we remove the device and refund the price." Needs X, the measuring method, who measures, and a refund budget.
- **Pay in parts:** number of months, any fee, and what happens if a payment is missed (device already fitted).
- **Reviews:** written consent form for customers; collect at least 5 real reviews before showing any.
- **Referral reward:** what both sides get (for example a free service) and when it is earned (referred vehicle fitted and paid).
- **Varta prices:** Finance enters approved prices in Admin → Products after the forwarder and duty checks (see the confidential pricing workbook).
