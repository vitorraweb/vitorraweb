# Digital sales: decisions (8 Dec 2026)

John asked IT to decide the open points from planning/11 using the research (11a) and the Varta pricing model. These are the decisions, the reasons, and where each one lives. Finance and the Director can change any figure later without new code (the setting is named).

## 1. Varta prices
- **Decision:** publish online prices for the **8 models with firm EADL prices only**, at the **retail level (35% gross margin, VAT included, ex-works Kampala)**. The 107 others stay "Price on quote" until EADL sends the full export price list. Volume and trade buyers get a written quote.
- **Why 35%, not lower:** freight (€9,700 per container) and duty (25%) in the model are still placeholders. If the forwarder quote or the duty rate comes back higher, a 35% margin still leaves a profit; 25% might not. Lower it once the real landed cost is known.
- **Prices (UGX, VAT incl.):** Blue A14 40Ah 470,000 · Blue B31 45Ah 525,000 · Blue E24 70Ah 780,000 · Silver C30 54Ah 670,000 · Silver E44 77Ah 910,000 · Professional LFS60 60Ah 695,000 · Professional LFS75 75Ah 815,000 · Heavy Duty J3 125Ah 1,550,000.
- **Where:** `VartaLaunchPricesSeeder` writes them once; after that Finance edits them in Admin → Products. No cost prices are in the code.

## 1a. Varta estimated prices (9 Dec 2026)
- **Decision (John Oluwaseyi, 9 Dec 2026):** publish online prices for the **74 models EADL has not priced** (Blue, Silver, Professional, Heavy duty), using the estimated cost from the pricing workbook **raised by 15%**, then the same retail rule (35% margin, 18% VAT, rounded up to UGX 5,000). If an estimate is up to 15% too low, the sale still makes money. Mirror-image twins of a firm-priced model (A13/A15 = A14, B32–B34 = B31, E23 = E24) take the twin's firm price, so one battery never shows two prices.
- **Not priced:** AGM, EFB and Black (33 models): no comparable EADL price, so they stay "Ask the price on WhatsApp".
- **Where:** `VartaEstimatedPricesSeeder` (fills only empty prices, marks `meta.price_basis = estimate`). Finance replaces them in Admin → Products when EADL's full export list arrives; check Kampala dealer prices for 45, 70 and 100 Ah meanwhile.
- **Battery collection point:** the Vitorra office, Padre Pio House, Plot 32, Lumumba Avenue, Kampala.

## 2. Pay in parts (FET)
- **Decision:** deposit now, then the balance in **3 equal monthly payments**, **no fee**, for **1 or 2 vehicles** per order. Larger fleets use the staff instalment plans through Sales.
- **Missed payment:** reminder on the due date, **14 days' grace**, then a call from Sales. The device remains Vitorra's property until the order is fully paid (stated at checkout).
- **Why:** paying in parts is how East Africans buy big items (M-KOPA, Starlink Kenya). Three months keeps the credit risk small and needs no lending licence or interest calculations.
- **Where:** `FET_PAY_IN_PARTS_MONTHS=3` on the server; the 2-vehicle limit is in the code.

## 3. Fuel-saving guarantee
- **Decision (draft wording):** "If your fuel use has not fallen by at least **5%** after **30 days**, measured with a fuel log we set up with you at fitting, we remove the device and refund the price in full." One claim per vehicle; up to 3 vehicles per customer.
- **Why 5%:** the CTI test measured 13.9%; normal month-to-month variation is about 3–5%. A 5% bar is above the noise and well below the tested result, so honest claims are rare and dishonest ones are hard.
- **Refund budget:** set aside **10% of online FET revenue for the first 3 months**; review the claim rate after that.
- **Where:** home page, buy page and the returns policy. **Switched on provisionally by John Oluwaseyi on 9 Dec 2026**, pending the Director's sign-off of the wording and the 10% refund budget. To withdraw: set `NEXT_PUBLIC_FET_GUARANTEE=off` on Vercel and redeploy. Anyone who bought while it was shown keeps it.

## 4. Reviews
- **Decision:** after a fitting, the customer gets a link to rate it (1–5) with an optional comment, and must tick consent to publish their first name and town. Staff approve each review. Nothing shows on the site until **5 approved reviews** exist; then all approved ones show, good and bad.
- **Why:** reviews lift sales most on expensive items, but only real ones with consent (DPPA 2019); showing imperfect ratings makes them believable.

## 5. Referral reward
- **Decision:** **"Give 100,000, get 100,000"**: the new buyer gets UGX 100,000 off at fitting and the person who referred them gets UGX 100,000 credit (or a free service) once the new vehicle is fitted and paid.
- **Why:** under 6% of the cheapest device, so it costs less than a sales visit, and it is paid only after a sale.
- **Where:** the buy page asks "Referred by someone? (their name or phone)"; it lands on the lead, and Sales applies the reward. Not automatic yet.

## 6. Home page
- **Decision:** with the digital-sales switch on, the home page becomes a shop front: FET and Varta first, each with a price and a "Buy" button, then how buying works, then proof. SEAL stays; coffee and logistics stay parked.
