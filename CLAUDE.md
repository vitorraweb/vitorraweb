# Vitorra Holdings Limited — Project Brief

## Who We Are

**Company:** Vitorra Holdings Limited  
**Website:** vitorra.org  
**Business:** Multi-sector holdings company operating across fuel technology (FET), healthcare (SEAL Wound Spray), premium coffee (Ugandan export), and logistics (freight & supply chain).  
**Primary Market:** Uganda (UGX) + International (USD via PayPal)

---

## Key People

| Role | Name | Contact |
|------|------|---------|
| Director / Boss | Solomon Okello | Decision-maker. Non-technical entrepreneur. Speak in business outcomes, never technical jargon. |
| Engineer / You | John Oluwaseyi | john@vitorra.org / leojohnseyi@gmail.com |
| Head of Operations | Victor Lojum | — |
| Senior Finance Officer | Joseph Rwabu | — |
| Senior Marketing Officer | Thurayya Nakayima | — |
| Finance Officer | Daniel Tuke | — |
| Marketing Officer | Sarah Nuwamanya | — |
| IT Officer | John Oluwaseyi | — |
| Brand Designer | Olivia Sandra | — |

> Solomon does not want to hear technical words. Always frame everything as a business problem and business solution — impact on revenue, customers, brand, and risk.

---

## Current State (June 2026)

### Overall Readiness: ~72% Done / 28% Remaining

The priority revenue product (FET) now has a **public full-line pricing guide and an interactive savings calculator** that drives enquiries. The **Coffee Shop has been intentionally taken offline** — held behind a single feature flag until the team confirms real retail prices (coffee is not ready to be sold). The storefront, cart, and checkout code is complete and switches back on in one line. A live payment account remains the blocker on taking card / mobile-money payment (see Payment Strategy).

| Area | Done | Remaining | Status |
|------|------|-----------|--------|
| Brand Identity & Visual Design | **85%** | 15% | Premium redesign shipped |
| Public Pages (Frontend) | **85%** | 15% | Homepage, About, 4 product pages (FET now w/ pricing + calculator), Enquire, Blog done; Coffee Shop gated |
| Technology Foundation (SEO & Growth) | 50% | 50% | ISR on blog/homepage/shop; sitemap pending |
| Security & Customer Trust | **90%** | 10% | Server-side price validation; **2FA, audit log, login throttle, token surface-scoping, encrypted file uploads, HttpOnly-cookie auth option, 12-char + breached-password policy** (see Security Hardening) |
| Business Operations (Orders, Admin) | 80% | 20% | Checkout built (orders + line items) but paused while coffee is gated; admin order management updated; **B2B installment plans added** |
| Backend API & Integrations | 65% | 35% | Products, blog, enquiry, contact, orders/checkout, transactional email (Resend) wired; payment gateway pending |
| Reliability & Uptime Systems | 30% | 70% | No monitoring in place |
| **Internal Operations Platform** | **100%** | — | **Staff/HR portal, leave, monthly reports/probation, recruitment (AI CV), CEO report, supplier onboarding, B2B installments, full accounting (invoicing/VAT/AI receipts/recurring) — all shipped (June 2026)** |

---

## Rebuild Progress Log

Week-by-week history: `planning/08-rebuild-progress-log.md` (moved out to keep this file under 40k chars). Current state and what's pending are below.

---

## Internal Operations Platform (June 2026)

A full internal-operations suite was built on top of the marketing site (from the Head of Finance's brief). All shipped, tested (108 backend feature tests), and deployed.

### Roles & surfaces
- **Roles:** `admin`, `ops`, `employee`, `customer`. New `employee` role = staff-portal only (no admin panel).
- **Three internal surfaces, one `users` table:** `/admin/*` (admin+ops), **`/staff/*`** (all staff — employee self-service), `/account/*` (customers). Plus public **`/careers`** and **`/suppliers`** (English-only, excluded from i18n middleware).
- **Sessions:** tokens now expire — staff default **8h** (admin-editable in Settings → Security), customers 30 days. Self-service password change (`POST /auth/password`) for staff + customers.
- **Role fix-up:** `php artisan staff:set-role <email> <admin|ops|employee>` (guards the last admin). Use this — never tinker — to change roles.

### Admin modules (config/admin_modules.php)
Added `people` (HR — ops/finance/leadership), `executive` (CEO report — leadership/finance), `suppliers` (ops/finance/leadership), `accounting` (finance/leadership — record + view), and `accounting_approve` (senior finance only — approve + manage; **per-person grant**, not a department default). `google_ads` (marketing/finance/leadership) reads `/admin/google-ads`; connecting the ad account is admin-only. Module access is per-department; **existing ops accounts with a custom permission set must have new modules ticked in `/admin/staff`**. Admins always get everything.

### Phase 1 — Staff/HR portal (`/staff`)
- **Profile & security** (own password change), **My documents** (private contract/HR files), **My supervisor**, **My team** (supervisors only).
- **Leave tracker** (`/admin/people/leave-tracker`): per-employee balances for a year + CSV; **printable leave form** PDF (`LeaveFormController`, employee + immediate-supervisor signatures, office block for Ops/Finance); calendar colours per person (`colour` from `PeopleController::colours()`, tokens `--o-person-0…11`), Month + Timeline views. Operations enters leave taken on paper (`POST /admin/people/leave-record`, `recorded_by`; started leave only, approved at once, not cancellable by staff). No HR department: Operations manages staff. Announcements can be emailed (`announcements:email`).
- **Leave:** apply (live working-day count excl. weekends + Uganda public holidays), rules — same-department clash, company-event blackout, annual-balance; sick leave requires a private medical doc; **two signatures required — Operations (admin/ops) + Finance (`accounting_approve` grant only)**, from two different people, neither of whom may be the applicant; either may decline outright; emails both ways. Admin: **Leave** (review), **Holidays** (Uganda 2026 seeded + company events). `holidays:notify` cron reminds staff ~3 days out.
- **Monthly reports:** employees submit a checklist + summary; supervisors rate (1–5) + comment; reviewed reports lock. Admin **Probation** watch: staff in first 3 months, days remaining, report status.
- **Recruitment:** public **`/careers`** (job board + apply with **AI CV extraction** via Claude Haiku → auto-fill), admin **Careers** (openings + applicant pipeline, CV download). CVs on private disk; `applications:purge` enforces 6-month retention.

### Phase 2 — CEO finance report (`/admin/executive`)
- Business-language dashboard: money received (paid, by currency) + period-over-period deltas, money owed, new orders/enquiries, conversion, response time, product demand, prospect pipeline. Periods: this month / last month / last 7 days.
- `executive:report` cron emails the summary to the CEO (To) + Ops/Finance (CC) **monthly + weekly**. Recipients set in Settings → Executive report (`exec_report_to` / `exec_report_cc`).

### Phase 3 — Supplier onboarding (`/suppliers`, admin `/admin/suppliers`)
- Public self-registration: company details, **bank details (encrypted at rest)**, document uploads (private disk). Admin review: approve / reject / request-info, document download, **assign an approver** (creates a Task). Ops emailed on new applications.

### Phase 4 — B2B installments (admin order detail + `/account` portal)
- Per-order **pay-in-parts plan** (`installment_plans` + `installment_payments`). Staff record each part-payment offline; order `payment_status` auto-updates pending → partial → paid (receipt generated on full pay). Customer sees the schedule + balance in their portal. Provider-agnostic — pay-online-in-parts can layer on when a gateway lands.

### Phase 5 — Accounting ("Vitorra Books", `/admin/accounting`)
A multi-currency cash-ledger bookkeeping tool with **maker–checker** approvals (junior finance records drafts; senior finance — `accounting_approve` — approves; only approved entries move balances/P&L). Built up to sevDesk-style capability.
- **Core:** finance accounts (UGX/USD/EUR balances), categorised income/expense/transfer transactions (draft→approve→void), supplier **bills/payables**, **budgets** (actual-vs-cap), and reports — P&L, cash position, payables, **per-sector profit** (FET/SEAL/Coffee/Logistics). Feeds the Executive "from the books" block (income/spend/profit/cash).
- **Invoicing (A/R):** auto-numbered (`INV-YYYY-####`), per-line **VAT**, branded **PDF**, email **send**, statuses draft→sent→partial→paid + overdue; record payment posts a draft income txn that settles the invoice on approval. `invoices:remind` cron chases overdue.
- **AI receipt capture:** `ReceiptExtractionService` (Claude) reads an uploaded receipt → auto-fills the transaction (vendor/date/amount/VAT). Reuses `ANTHROPIC_API_KEY`; graceful without it.
- **VAT:** per-line output VAT on invoices + input VAT on expenses → VAT report (payable/reclaim per currency).
- **Recurring:** monthly rent/salary/subscription templates → `finance:recurring` cron generates drafts. **Accountant CSV export** of all transactions.
- **FET stock** (Accounting → Stock, `FetStockController`): movements per model rolled up weekly, plus **custody** — every entry names a holder (`holder`; "Received by" for a delivery, "Taken from" otherwise; blank / "Victor" / "Operations" = main store `FetStockMovement::MAIN_HOLDER`, the Operations office). **Handed over** = two linked rows (`transfer_id`). "Where the devices are kept" summary + signable PDF (`/stock/holders-pdf`). Finance (`accounting`) corrects entries (`PATCH /stock/{id}`, audited before/after); removal stays senior-finance only. No change may leave the company or any holder below zero.
- All amounts per currency (never summed across currencies). Tables: `finance_accounts`, `finance_categories`, `finance_transactions` (+`vat_rate`/`vat_amount`), `supplier_bills`, `finance_budgets`, `invoices`, `invoice_items`, `recurring_entries`. Default categories via `FinanceCategoriesSeeder`.

### Scheduled commands (ride the existing cPanel `schedule:run` cron)
`holidays:notify`, `digest:send`, `executive:report` (monthly+weekly), `applications:purge` (6-month), `invoices:remind`, `finance:recurring`, **`campaigns:send`** (every minute — drains prospect outreach campaigns; no-op when idle), **`google-ads:sync`** (hourly 3 days + nightly 30; no-op until connected), **`leads:score`** (hourly decision engine), **`receipts:read`** (every minute; AI-reads scanned receipts), **`teams:deliver`** (every minute; retries Teams channel alerts), plus the spatie backups.

### Pending (operations setup, not code)
- Set executive-report recipients in `/admin/settings`; grant new modules to existing ops accounts (incl. **"Accounting — approve"** for the Senior Finance Officer); optionally link **Careers** + **Suppliers** in the public footer; set `ANTHROPIC_API_KEY` on prod to enable CV/receipt auto-read (both work manually without it).

### Reception & street screen (October 2026)
`/display` is a loop of about three minutes built like international outdoor advertising (`components/display/Stage.tsx` + `scenes.ts`), **composed for 1920×1080**: a true 16:9 stage, black bars on any other screen shape, everything inside in `cqmin`. Order: ident (`VITORRA / BUILT FOR WHAT MOVES EAST AFRICA.` over Kampala) → personal welcome (reception only, set in **Operations → Reception screen**, auto-expires; `DisplayController`, public `GET /api/display`) → the FET 3D film (`public/videos/fet-reel.mp4`, played once with timed captions, `FET_REEL`) → a real FET fitting in Kampala (`fet-install.mp4`, `FET_INSTALL`, plate trimmed out) → four business films → credentials, one at a time → Visit us + WhatsApp QR.

Each business film keeps its long slot (24s, street 26s) and runs four moments inside it (`MOMENT_STARTS`): picture → headline → proof → call to action. **"The advertisement speaks, the interface whispers"**: one idea per moment, no boxed cards, strict scale between number, headline and small print (`Moment.number.size`, `room`, `max`), and compositions that differ on purpose. Each message can have its own photograph (`Moment.still`, `ctaStill`) and colour wash (`left`/`bottom`/`full`); each business has one accent and tint. SEAL's can (`public/display/seal-pro.png`) is rim-lit and larger than the frame. Street CTAs show a short address (`/fet`, `/seal`, `/coffee`, `/freight`: redirects in `next.config.ts`), never a QR code; TV and projector keep QR. `UtilityBar` holds time, weather, rates and ticker, deliberately quiet, with one touch of gold. Headlines rotate each loop (`more`, preview `&turn=1`). **Time of day follows Kampala** (`daypartAt`): `timed` swaps the copy (FET traffic lines morning and rush, coffee morning line) and after 20:00 the picture drops 30% on TV and street. All screens are dark, by day and by night, including the projector. The street screen also follows the sun (`LIGHT`, `lightAt`): lifted in daylight, softer at dawn and dusk, dimmed after 19:00.

`/display/street` (or `?mode=street`) = graded for daylight, never a visitor's name. `/display` (= `/display/projector`) = wall projector: wider overscan-safe margins, heavier small type; `?mode=tv` = dark TV look; `?scene=check` = projector focus/keystone pattern. Preview with `?scene=<id>`, `&moment=0…3`, `&at=morning|day|rush|night`. All install as full-screen apps (`public/display*.webmanifest`); otherwise first click/tap/F goes full screen; wake lock keeps them on. Every mode carries the `UtilityBar` (time, Kampala weather, UGX rates, ticker of `TICKER_LINES` + latest blog headlines). Overlay drifts a few px every 3 min against burn-in. ⚠ Coffee lines on the screens must stay export-only: no offer to buy a cup or bag in Kampala while the shop is closed.

### Selling advert time on the street screen (November 2026) — built, hidden
`/advertise` (English, noindex, not in sitemap): package → start date → 15-second video → details → bank transfer → proof (`/advertise/booking/{token}`). **Prices live only in `backend/config/screen_ads.php`**, from Finance's rate card (Joseph Rwabu's `Vitorra_Weekly_Advertising_Booking_Calendar.xlsx`, 2 Nov 2026): Trial 7 days UGX 150,000, Standard 30 days 450,000, Growth 30 days 850,000, High Visibility 30 days 1,600,000. The sheet's per-10-minute formula is marked unapproved and is not used. Plays an hour 15/15/30/60, on air 6am to 10pm every day. Advert rules, refund terms and who reviews are in PROGRESS.md. Hidden by `SCREEN_ADS_ENABLED` (backend and Vercel, both default off); `SCREEN_ADS_PREVIEW_KEY` on both opens `/advertise?preview=<key>`. Videos go from the browser straight to Vercel Blob (`/api/screen-ads/upload`, needs `BLOB_READ_WRITE_TOKEN`) because uploads through the site are size-capped; MP4 H.264 only (`isH264`). Paid first, reviewed second: `awaiting_payment → payment_submitted → payment_confirmed → approved | rejected → refunded`. Finance (`accounting`) confirms money and refunds; `screen_ads` approves or refuses; **Operations → Screen bookings** (`/admin/screen-ads`). Approved adverts reach only `/display/street` (`GET /display/adverts`), between scenes, at the booked plays an hour.

### Street screen programme (November 2026)
`/display/street` runs Finance's 4-minute programme (`display/programme.ts`): 12 paid 15-second units plus at least 60s of house content, clock-based so a sold unit gets exactly 15 plays an hour. Packages are units (Trial and Standard 1, Growth 2, High Visibility 4); booking refuses over 12 per day (`Services/ScreenAds/Inventory`). The screen, connected from Screen bookings (`?screen=` key, kept in localStorage), posts `/display/heartbeat` each minute and `/display/plays` per advert: the evidence behind delivery reports and the downtime log (`screen:watch`). Terms at `/advertise/terms`.

### Screen editor (November 2026)
Operations → **Screen editor** (`/admin/screen-wording`): **Running order** (`components/admin/ScreenRunningOrder.tsx`) orders and switches off built-in scenes and adds Vitorra's own videos and 1920 × 1080 designs (`screen_media`, `ScreenMediaController`, setting `display_programme`; uploads to Blob under `screen-media/`, staff-only via the console token), and **Wording**. `storyFor()` applies the order. Customer adverts may be a 1920 × 1080 design shown for 15 seconds (`media_type`).

### Screen wording in the console (November 2026)
Operations → **Screen wording** (`/admin/screen-wording`, `screen_ads` module) edits every word on the screens; changes are stored in the `display_copy` setting and reach running screens through `GET /display` within a minute. The defaults stay in `scenes.ts`, and `walk()` is the single list of editable fields. Numbers, prices, links and pictures are not editable. See PROGRESS.md.

### CRM, round two (October 2026)
**Sales → Today** (`/admin/sales/today`): overdue/due follow-ups, unanswered enquiries (flags free-assessment requests + contact preference), hot prospects, deals closing in 30 days — one-tap Call/WhatsApp. **Customer panel** (`components/crm/CustomerDrawer`): log calls/WhatsApp/visits/meetings with outcome + next step (`sales_activities`; outcomes move the pipeline stage / prospect status forward only), deal value/product/expected close/lost reason (`customer_notes` deal_*), full timeline (enquiries, orders, emails, campaign opens/clicks, activities). Pipeline shows deal values, next steps and a weighted forecast (`CustomerNote::STAGE_PROBABILITY`). `CrmController`, routes `/admin/crm/*` (customers or prospects module). Enquiry form asks contact preference (all products) and, for FET, a free on-site assessment (when/where).

### Staff management, round two (October 2026)
Console **My work** app (`/admin/me/*`) = the staff portal's self-service on the console session (console tokens carry `staff`; `lib/staff-auth.ts` switches token/links when under `/admin`) — Leadership/Ops/Finance never sign in twice; employees keep `/staff`. **People** app adds Overview (`/admin/people`: away, pending signatures, missing reports, probation/contract ends, birthdays/anniversaries), Employees (HR record incl. employment type, contract end, DOB, emergency contact, leave taken — `PeopleController`, `people` module; role/access stay admin-only in Settings → Staff), Leave calendar (types; staff see own department, approved only, no type) and Announcements (shown on staff homes). Staff edit own phone + emergency contact (`PUT /staff/profile`).

### PostHog web analytics (October 2026) — `docs/posthog.md`
Public pages only (`lib/posthog.ts` private list), proxied via `/ingest`; cookieless until consent, cookie + session replay after. Console **Insights → Website** (`/admin/website`, module `google_ads`) + Overview live strip read PostHog server-side (`POSTHOG_PERSONAL_API_KEY`, query:read). Frontend env: `NEXT_PUBLIC_POSTHOG_KEY/HOST/UI_HOST`.

### Growth: lead capture and fresh content (October 2026)
- **FET Buyer's Pack** (`components/sections/FetBuyersPack`, on the FET page after the calculator and on the catalogue): name, email, fleet size → emails the published price list (read from the product records), device guide, datasheet and catalogue link, and logs an FET lead in Enquiries (`POST /fet/buyers-pack`, turnstile, `FetBuyersPackController`). PostHog `buyers_pack_requested` counts as a website lead; Ads uses `NEXT_PUBLIC_GOOGLE_ADS_LABEL_PACK` or the enquiry label.
- **Spotlight** (Marketing → Spotlight, `blog` module): dated message under the homepage and FET heroes, EN/SW, priority; public `GET /spotlight?page=home|fet&locale=` (5-min cache, cleared on save). Nothing shows when none is live.
- **Stock "Under trial"**: a hand-over (type `trial`) to a holder named `On trial: <client>`; still company stock; sell from or hand back from that holder.
- **Marketing drafts** live in `marketing/` (campaign drafts; daily briefings on the `marketing-briefings` branch).

### Microsoft Teams (October 2026) — `docs/microsoft-teams.md`
Chat-in-Teams deep-link buttons (staff/team/colleagues; address = `microsoft_email` or a `MICROSOFT_365_DOMAINS` login), **Meetings** (Operations app; pasted Teams join links, host-allowlisted), channel alerts via a **Workflows webhook** (`TEAMS_WORKFLOW_WEBHOOK_URL`, server-only; `teams_notifications` outbox, dedupe + bounded retries), and a **dashboard tab** (`/teams/dashboard`, only route frameable by M365 hosts) signed in with Entra SSO verified server-side (`POST /auth/teams`, single tenant, oid pinned, 2FA kept). Package: `scripts/build_teams_app.py` → `teams-app/dist/vitorra-teams.zip`. No Graph permissions.

---

## Security Hardening

A dedicated June 2026 security pass after auditing the staff/finance/ops modules. All shipped + tested; default behaviour unchanged on deploy.

- **Two-factor auth (TOTP):** self-service per staff member at `/admin/profile` + `/staff/profile` (`TwoFactorPanel`). `pragmarx/google2fa` + `bacon/bacon-qr-code`; secret + recovery codes **encrypted at rest**; confirm-before-enable (lockout-safe, opt-in). Login: a valid password with 2FA on returns `two_factor_required`, then the client re-submits with a TOTP or recovery code. Endpoints: `/auth/2fa/{setup,confirm,disable}`.
- **Audit trail:** `activity_logs` table + `App\Support\Audit::log()`. Records HR-doc / medical-note / CV / supplier-bank-detail access and transaction approve/void, role change, password reset, 2FA on/off. Admin-only viewer at **`/admin/audit`** (`AuditController`).
- **Encryption at rest for confidential uploads:** `App\Support\SecureFile` — every private-disk upload (HR docs, medical notes, supplier docs, CVs, finance receipts) is stored as `VENC1:` + encrypted payload; downloads transparently decrypt; legacy plaintext files still read. CVs stay plaintext only in the short-lived `applications/pending` folder (for the AI read), encrypted on move.
- **Access tightening:** medical notes are **HR-only** (admin or `people` module — a line manager can approve leave but not open the doctor's note); admin password reset revokes that user's other sessions; login throttled (`throttle:8,1`).
- **Sessions & passwords:** all staff sessions use the short, admin-configurable lifetime (default 8h); **active-sessions** panel (list signed-in devices / "sign out other devices", `/auth/sessions*`, `SessionsPanel`); password policy `Password::defaults()` = min 12 + breached-password check (`uncompromised()`) in prod.
- **Token surface-scoping:** login takes a `scope` (`admin`|`staff`|`customer`); the Sanctum token carries that ability (clamped to role), and `/admin`, `/staff`, `/account` are gated by `RequireTokenAbility` — a staff-portal token can't be replayed against the admin panel. `*` tokens (legacy) pass; only real bearer tokens are constrained.
- **HttpOnly-cookie auth option (XSS hardening):** Sanctum SPA mode built **alongside** Bearer tokens (`statefulApi()` + `lib/http.ts`). **Off by default**; switch on with backend `SANCTUM_STATEFUL_DOMAINS` + `SESSION_DOMAIN=.vitorra.org` + `SESSION_SECURE_COOKIE=true` and Vercel `NEXT_PUBLIC_AUTH_MODE=cookie`. Reversible.
- ⚠ **Never rotate `APP_KEY` in prod** — encrypted files + 2FA secrets become unreadable.

Tests: `Tier1SecurityTest`, `TwoFactorTest`, `TokenScopeTest`, `SessionsTest`, `SecureFileTest`.

---

## Design System — CURRENT (Updated June 2026)

### Typography (Upgraded from Playfair + Inter)

| Role | Font | Notes |
|------|------|-------|
| Headings H1–H6 | **Cormorant Garamond** | Luxury serif — used by LVMH, premium agencies. High-contrast thin/thick strokes at display sizes. Weights 300–700, normal + italic. CSS var: `--font-playfair` |
| Body + UI | **DM Sans** | Geometric humanist — Notion's font, Google product pages. More distinctive than Inter. Variable font. CSS var: `--font-inter` |

> Both fonts reuse the existing CSS variable names (`--font-playfair`, `--font-inter`) so all components inherit automatically — no component-level changes needed.

### Colour Palette

| Token | Hex | Use |
|-------|-----|-----|
| Vitorra Gold | `#C5B27A` | CTA fills, accents, decorative elements |
| Gold Light | `#D4C49A` | Hover states |
| Gold Dark / Text | `#7A6020` | Readable gold on light surfaces |
| Ivory Canvas | `#F2F2F2` | Default page background |
| Lifted Ivory | `#FAFAF8` | Nested cards, raised sections |
| Charcoal | `#1E1E1E` | Headings, footer, dark hero |
| Body Text | `#454545` | Default body paragraphs |

### Design Language

- **Stripe-inspired** section flow: dramatic dark/light alternation, aurora gradient meshes, clean white product sections
- **Mastercard gestures**: floating pill nav, ghost watermarks, circular team portraits, orbital arcs, stadium cards (40px radius)
- **Premium effects implemented** (see globals.css):
  - `hero-aurora-right` — drifting gold glow on right side of all dark heroes
  - `hero-grain` — film-grain texture overlay on dark sections
  - `float-element` — levitating animation for FET product image
  - `glow-card` — gold border glow on product card hover
  - `stat-card` / `stat-orb` — glassmorphism stat cards with radial gold orb
  - `cta-aurora-1/2/3` — three drifting aurora blobs in Final CTA
  - `auth-cert` — hover gold-left-border on certification list items
  - `authority-grid-bg` — subtle gold grid pattern for authority sections
  - `line-draw` keyframe — gold underline draws left-to-right on stat completion
  - Corner bracket SVGs — luxury editorial framing in FinalCTA
  - Inverted semicircle arc vectors in FinalCTA (mirrors Why Vitorra rising arcs)
  - Digit scramble animation in StatsBand (numbers cycle through random digits then lock)

### Console (October 2026)

The admin console uses the website's design system (December 2026 upgrade, phase 1): the "site" skin (`.admin-console[data-skin="site"]` in `globals.css`) re-points the `--o-*` tokens to the site palette, Hanken Grotesk, pill buttons, 20px cards and a light top bar, light and dark. The earlier Odoo look remains as `data-skin="classic"` (profile menu → Look, `lib/console-theme.ts`). Colours come only from the `--o-*` tokens (never a hex in a console component). Charts use `components/admin/reporting.tsx` (`GraphView` graph ⇄ pivot, `KpiTile`). Phase 2 added the left rail (`components/admin/ConsoleSidebar.tsx`, apps by area, current app's menu, folds to icons) and a home of app cards by area.

**Console alerts (phase 3, December 2026).** `App\Support\Alerts::toModule($module, $category, title, body, url)` / `toUsers()` sends a `ConsoleAlert` (database + browser push via `WebPushChannel`, deferred until after the response) to staff who can open that module, never to the person who caused it. Categories and the app each counts toward live in `Alerts::CATEGORIES` (leads, sales, orders, approvals, leave, hiring, tasks, suppliers, screen). Raised at: new enquiry/lead, order/reservation, payment (order, instalment, invoice), leave awaiting a signature, task assigned, job/supplier application, a draft entry awaiting finance approval, advert payment proof. Bell (`NotificationBell`): Unread/All, pop-up card for new alerts, unread counts per app feed the rail. Browser alerts: `minishlink/web-push`, service worker `public/console-sw.js` (scope /admin/), Profile → Alerts (`AlertsPanel`) to switch on per browser and choose kinds (`users.alert_prefs`, table `push_subscriptions`). Keys: `php artisan webpush:keys` on the server (writes WEBPUSH_PUBLIC_KEY / WEBPUSH_PRIVATE_KEY to .env, prints only the public key), then `config:cache`. Without keys, alerts still show in the bell. Phase 4 fixed lists that stopped at their first page (Products, Orders, Messages, Blog, Media, Reviews) and added search; "/" focuses a screen's search. Phase 5 (accessibility): every control named and labelled, contrast to WCAG AA in light and dark (`--o-faint` #6E6E68, `--o-on-accent` for text on gold, danger/success tokens instead of hex), a visible focus ring; no sideways scroll at 390/768px. Use the tokens, never hex, in console code.

### Cinematic layer (October 2026)

On top of the Quiet Authority system (paper/ink, Fraunces + Hanken Grotesk, gold as a line): Lenis smooth scroll, React view transitions, cursor ring, magnetic buttons, a real-time 3D FET device (three.js / react-three-fiber), pinned and sideways scroll chapters. Motion components live in `frontend/src/components/motion/`, 3D in `components/three/`. Public site only; every effect is off under prefers-reduced-motion. See PROGRESS.md "The cinematic redesign".

### Section Flow Principle (All Pages)

Dark → Gold strip → White → Dark → White → Ivory → Dark → Ivory → White. Never two heavy dark sections consecutively.

---

## Pages Built (Frontend — `rebuild` branch)

### Fully Built & Designed

| Page | Route | Status | Notes |
|------|-------|--------|-------|
| Homepage | `/` | ✅ Complete | 11-section premium layout |
| About | `/about` | ✅ Complete | 8-section, all 8 team members with photos |
| Fuel Eco Tech | `/products/fuel-eco-tech` | ✅ Complete | VW T5 test data + **public 4-tier pricing guide + savings calculator** (UGX) |
| SEAL Wound Spray | `/products/seal-wound-spray` | ✅ Complete | **Rebuilt from product deck** — chitosan/FDA story, 3 variants, how-it-works, specs, trust signals, safety |
| Vitorra Coffee | `/products/coffee` | ✅ Complete | Aligned with design system |
| Logistics | `/products/logistics` | ✅ Complete | Aligned with design system |
| FET Catalogue | `/products/fuel-eco-tech/catalogue` | ✅ Complete | Premium range page: chooser, one spread per device (applications, price installed, Reserve/Quote), comparison, live stock badges from the stock book (`GET /fet/availability`: in stock / only N left (≤3) / to order, never full counts, 5-min refresh). Same badges on the FET page pricing |
| Enquiry / Quote | `/enquire` | ✅ Complete | Dark hero, sector-adaptive, 3-step form |
| Blog (list) | `/blog` | ✅ Complete | ISR, placeholder state when backend offline |
| Blog (post) | `/blog/[slug]` | ✅ Complete | Dynamic, fetches from API |
| Coffee Shop | `/shop` | ⏸ Gated | Code complete; flag-gated → "launching soon" page until retail prices confirmed |
| Coffee product | `/shop/[slug]` | ⏸ Gated | Built; redirects to `/shop` while gated |
| Cart | `/shop/cart` | ⏸ Gated | Built; redirects to `/shop` while gated |
| Checkout | `/shop/checkout` | ⏸ Gated | Built; redirects to `/shop` while gated |
| Legal pages | `/legal/*` | ✅ Complete | Privacy, T&C, Returns, Cookie Policy |
| Cookie Banner | (component) | ✅ Complete | GDPR-compliant |
| Certifications | `/trust/certifications` | ✅ Complete | URSB registration + cert cards |
| 404 | `/_not-found` | ✅ Complete | Branded |
| Admin panel | `/admin/*` | ✅ Functional | **Dashboard**, enquiries, **customers**, **prospects CRM** (CSV import), **blog CMS** (sanitised), **media library**, **product management**, **system settings** + **users & roles** (admin-only), messages, orders |
| Admin login | `/admin/login` | ✅ Complete | Sanctum auth |
| Contact | `/contact` | ✅ Complete | Premium redesign + bilingual EN/SW (2026-06-08) |

### Pending Build

| Page | Route | Priority |
|------|-------|---------|
| ~~Customer Portal~~ | `/account/*` | ✅ Built (2026-06-04) — register/login, dashboard, orders + detail, enquiries, documents, profile |
| Careers | `/careers` | Low |

---

## Homepage Sections (Current — 11 sections)

1. **Hero** — Cinematic sector-switching (5 sectors, auto-advance, video for FET). Aurora + grain.
2. **Trust Marquee** — Gold strip, seamless credentials ticker, pauses on hover.
3. **Authority** — Compact split panel. Left: "Independently certified. Internationally proven." + large "6" number. Right: 6 certification list items with hover gold-left-border effect.
4. **FET Spotlight** — Dark, gold aurora. Floating product image with 2 badge chips. 3 proof points + quick-fact pills.
5. **Product Suite** — 3 cards (SEAL, Coffee, Logistics) on white with `glow-card` hover.
6. **Testimonials / Proven Results** — VW T5 test report data (13.9% reduction, CTI GmbH signed November 2025). Before/after CSS bars, key findings, 3 metric chips.
7. **Stats Band** — 4 glassmorphism cards on warm ivory. Digit-scramble animation fires on scroll-in. Gold completion line draws after lock.
8. **Sectors Strip** — Centered, Stripe mixed-weight headline. 6 sector icon pills.
9. **Why Vitorra** — Dark glass panels, semi-circle arc vectors.
10. **Team Teaser** — 8 overlapping portrait avatars, tooltip on hover.
11. **Blog Preview** — 3 recent posts (server component). Falls back to editorial placeholders when backend offline.
12. **Certifications** — URSB incorporation credential card.
13. **Final CTA** — White, corner bracket SVGs, inverted arc vectors, 3 aurora clouds, magnetic button.

---

## Key Product Data — FET (Priority Revenue Product)

**VW T5 Test Report (CTI GmbH — November 2025):**
- Vehicle: VW T5, Landesbaubehörde Stadthagen, Hannover, Germany
- Period: January–October 2025
- **Before FET:** 11.52 l/100km over 13,468 km
- **With FET:** 9.92 l/100km (first full month)
- **Reduction: 13.9%** — well above normal operational variation (±3–5%)
- Signed by: Holger Walprecht, CTI GmbH, Lippstadt, 10.11.2025
- Financial: €900–€1,300 annual savings, 3–5 month payback
- Report file: `FUEL ECO TECH PRESENTATION.pdf` + `FET-Test-Report-VW-T5.pdf` in project root

**FET Certifications (all independently issued):**
ISO 9001:2015, ISO 14001:2015, ISO 27001, Zurich Product Liability, AVL Technologies (lab validated), qm-solutions GmbH (German certified)

**FET Pricing — from the printed FET product catalogue (October 2026, UGX, installation included):**

| Tier (model) | Fits (manufacturer ranges, `data/fet-applications.json`) | Price (UGX) |
|--------------|------|-------------------|
| FET-PRO-FI | Small/compact/mid cars, mini-buses, vans (1.0–2.0L) | 1,891,000 |
| FET-PRO-FII | SUVs, large cars, Sprinter-class vans (1.5–3.0L) | 3,245,000 |
| FET-PRO-FIII | Light & medium trucks to 18t (3.0–9.0L) | 5,276,000 |
| FET-PRO-FIV | Heavy goods vehicles & haulage (10–16L) | 10,015,000 |

> Replaced the earlier EUR sheet (`FET_full_line_pricing.pdf`, €365.40–€1,957.30) on 2026-10-14. Prices live in **three places that must agree**: `frontend/src/lib/fet-pricing.ts` (site), `backend/database/seeders/FetPriceListSeeder.php` (what reservations charge — run `--class=FetPriceListSeeder` on prod after a change), and `scripts/generate_fet_pdfs.py` (datasheet PDF; refuses to build if it disagrees with the site). The catalogue's own engine ranges are narrower than the manufacturer's and are deliberately not used. Sales motion stays enquiry → free assessment → quote.

---

## Key Product Data — SEAL Hemostatic Wound Spray

Source: `SEAL HEMOSTATIC WOUND SPRAY.pptx` (project root). The SEAL page (`/products/seal-wound-spray`) was rebuilt from this on 2026-06-04.

- **What it is:** an **FDA-cleared (US 510(k))**, **chitosan-based** hemostatic aerosol for rapid bleeding control. Chitosan binds blood cells + platelets to form a fast, stable clot. Sterile chitosan dry-powder formula.
- **Three variants (one formula, three formats):**
  - **SEAL OTC** — 1.5oz, everyday/home/travel.
  - **SEAL PRO** — 2.5oz, ~80 PSI professional grade, first responders & tactical (moderate–severe hemorrhage).
  - **HemoSEAL Pet** — 2.8oz, sting-free, animal first aid (no fur-gluing).
- **Specs:** single-use · **36-month shelf life** · room-temperature storage (no refrigeration) · tested to **MIL-STD-810H** (heat/cold/altitude/humidity) · removal by saline/water + sterile gauze.
- **Trust signals:** FDA 510(k) clearance; field-deployed in EMS/military/tactical (approved by agencies incl. **Maryland EMS**); coagulopathy-tested (animal models); extreme-environment rated; **Made in USA**.
- **Safety (kept on the page — no overpromising):** NOT a tourniquet replacement (but reduces reliance where one can't be applied — neck/groin/underarm); **single-patient use** once activated (multiple wounds on the same patient OK).
- **Regulatory framing for Uganda:** the page presents the product's real **FDA/US** facts and offers full regulatory/compliance docs on enquiry — it does **not** claim Uganda NDA approval (BRD: NDA status pending; no local-approval claims). Efficacy is attributed to the product's testing/clearance, not stated as a Vitorra guarantee.
- **Sales motion:** B2B enquiry → product info → quote (no shop). OTC/Pet imply future B2C, not built at launch.

---

## Team — All Members (Photos in `frontend/public/team/`)

| Name | Role | Tier |
|------|------|------|
| Solomon Okello | Chief Executive Officer | CEO |
| Victor Lojum | Head of Operations | Leadership |
| Joseph Rwabu | Senior Finance Officer | Leadership |
| Thurayya Nakayima | Senior Marketing Officer | Leadership |
| John Oluwaseyi | IT Officer | Officers |
| Sarah Nuwamanya | Marketing Officer | Officers |
| Olivia Sandra | Brand Designer | Officers |
| Daniel Tuke | Finance Officer | Officers |

All 8 current members have real photos. No placeholder slots remain.

---

## Backend Status (Laravel — `backend/`)

- **Auth:** Sanctum installed, `personal_access_tokens` migration run ✅
- **Database:** SQLite for development (file at `backend/database/database.sqlite`); PostgreSQL planned for prod
- **Migrations:** users, personal_access_tokens, enquiries, contact_messages, products, **orders (header)**, **order_items**, blog_posts, roles
- **Admin accounts seeded:** `admin@vitorra.org` (Admin), `ops@vitorra.org` (Ops) — ⚠ default password `changeme123`, change on first login
- **Coffee catalogue seeded:** GOLD 250g / 1kg / gift box (slugs + prices mirror the storefront)

### API — Implemented ✅

- **Products:** `GET /products`, `/products/{slug}`, `/coffee/products` (returns `price_usd` from cents); **admin CRUD** `GET/POST/GET/PATCH/DELETE /admin/products[/{id}]`
- **Blog:** `GET /blog/posts`, `/blog/posts/{slug}` (serves sanitised `content_html`); **admin CRUD** `GET/POST/GET/PATCH/DELETE /admin/blog/posts[/{id}]`
- **Forms:** `POST /enquiries` (now accepts structured `requirements` JSON from the product-aware form; team email renders the full brief), `POST /contact` — team-notification emails, reply-to → sender
- **Newsletter:** `POST /newsletter/subscribe` (single opt-in, honeypot, consent IP/timestamp logged for GDPR), token-based `POST /newsletter/unsubscribe`; admin `GET /admin/newsletter/subscribers` (list only — **no admin UI or send capability yet**, see Pending)
- **Checkout:** `POST /orders` (guest, server-recomputes prices, stock check, reference), `GET /orders/{reference}`
- **Payments (gateway-agnostic):** `POST /orders/{reference}/pay`, `POST /payments/webhook/{provider}`
- **Exchange rate:** `GET /exchange-rate` (cached live rate, config fallback, **admin manual override** via settings)
- **Settings (admin-only):** `GET/PUT /admin/settings` — tax/currency/shipping/notification config
- **Customers:** `GET /admin/customers` (aggregated by email), `GET /admin/customers/detail?email=`, `PUT /admin/customers/note`
- **Users (admin-only):** `GET/POST /admin/users`, `PATCH /admin/users/{id}`, `POST /admin/users/{id}/password`, `DELETE /admin/users/{id}`
- **Media (admin+ops):** `GET/POST /admin/media`, `DELETE /admin/media/{id}` — upload to the public disk
- **Auth:** login, **register** (customer accounts), logout, me
- **Customer portal:** `GET /account/orders`, `/account/orders/{reference}`, `/account/enquiries`, `/account/documents`, `/account/profile` (GET+PUT) — scoped to the user's email
- **Admin:** stats, enquiries, messages, orders (line-item aware), **prospects** (list/filter/search, inline update, CSV import)
- **Prospects — segmented per product** (`?product=FET|SEAL`): each product line has its own list + industry verticals (`Prospect::CATEGORIES_BY_PRODUCT`). Natural key is **name + category + product**, so one company can be a prospect for two products. Import: `POST /admin/prospects/import` (product + category), or `php artisan prospects:import --product=SEAL`.
- **Outreach campaigns:** `GET/POST /admin/prospect-campaigns`, `GET .../{c}`, `POST .../{c}/run`, `POST .../{c}/cancel` — bulk email with **attachments**, sent **from `support@vitorra.org`** (not the staff member) in background batches. See Prospect Outreach Campaigns below.

### Pending

- **Live payment gateway** — blocked on business account (see Payment Strategy)
- ~~**Real email provider**~~ ✅ done (2026-06-15) — Resend live in production (`send.` subdomain, `MAIL_MAILER=resend`); dev still uses `log` driver
- **WhatsApp Business** notifications, DHL tracking
- **Decrement stock on payment confirmation** (intentionally not done at order placement)

---

## Payment Strategy (decided 2026-06-03)

- **Stripe is NOT available to a Uganda-registered business** — would require a separate company + bank account in a Stripe-supported country (US/UK/EU). A real legal/accounting step, not just a signup.
- **Decision:** build **provider-agnostic** now, choose the provider once the account is sorted. The Coffee Shop already takes orders; only the card/mobile-money charge waits on this.
- Scaffolded for **Flutterwave** (UGX cards + MTN/Airtel mobile money) + **PayPal** (international USD). Keys in `config/services.php` (empty).
- **Interim:** orders placed as `pending` / unpaid; team confirms payment offline and marks paid in admin.
- **To add a provider:** new class implementing `App\Contracts\PaymentGateway`, add a match arm in `AppServiceProvider`, set `PAYMENT_DRIVER` (`config/payments.php`).

---

## Branch Strategy

| Branch | Purpose |
|--------|---------|
| `master` | **Production branch** (deployed). The rebuild was merged in; the old React/Firebase site lives in history. |
| `rebuild` | Active development branch. Merged to `master` via fast-forward when shipping. |

Repo: `github.com/vitorraweb/vitorraweb`. Recover any old file: `git checkout <old-commit> -- <path>`.

---

## Deployment (live since 2026-06-06)

- **Frontend** → **Vercel**, root directory `frontend/`, at `vitorra.org` + `www.vitorra.org`. Env: `NEXT_PUBLIC_API_URL=https://api.vitorra.org/api`. `frontend/next.config.ts` allows `next/image` from `api.vitorra.org` (uploaded media / blog covers).
- **Backend API** → **Namecheap cPanel** at `api.vitorra.org` (docroot → `backend/public`), PHP 8.3, **MySQL** (prod), deployed via SSH + git. Path on box: `/home/okelvaxj/vitorraweb`. `QUEUE_CONNECTION=sync` (emails send inline — no worker). Redeploy: `ssh namecheap` (host `business194.web-hosting.com`, port 21098, user `okelvaxj`) → `cd vitorraweb && git pull` → `cd backend` → `$PHP /opt/alt/php83/usr/bin/composer.phar install --no-dev --optimize-autoloader` → `$PHP artisan migrate --force` → `$PHP artisan config:cache`, where **`PHP=/opt/alt/php83/usr/bin/php`**.
  - ⚠ The server's default `php` CLI is 8.2 and the app refuses to run on it, so **every** artisan or composer command on the box needs that 8.3 path (the website itself already runs on 8.3).
  - ⚠ The box does **not** pull new commits by itself (it was found four commits behind on 2026-10-14). Every backend release starts with `git pull origin master`; migrations and seeders (e.g. `--class=FetPriceListSeeder`) are run by hand.
- **DNS + email at GoDaddy** — nameservers **must stay at GoDaddy** (it runs Microsoft 365 email). ⚠ **Never** touch the M365 MX/SPF/DKIM/autodiscover records or change nameservers. Web records: `A @`/`A api` + `CNAME www`.
- **CORS** (`backend/config/cors.php`): allows apex + www + `localhost:3000` + `FRONTEND_URL`, plus `*.vercel.app` previews (pattern) and comma-separated `CORS_ALLOWED_ORIGINS`. Auth is Bearer-token (stateless), so no cross-subdomain cookie config needed.
- **Fresh-prod note:** dev enquiries/orders were guest test data and don't carry over — empty admin tables on launch are expected. **Prospects** are the only real business data: restore with `php artisan prospects:import --fresh` (loads the 163 cleaned leads from `backend/database/data/fet-prospects.json`).
- **Email:** Resend is live in prod (`send.` subdomain, doesn't clash with M365 SPF/DKIM) — order/enquiry/admin-reply emails send for real.
- **Pending on prod:** live payment gateway; change the seeded `changeme123` admin/ops passwords (use `php artisan staff:invite <email>` to reset + email new credentials).
- Full runbook: the deployment plan file (GoDaddy/Vercel/cPanel/Resend steps).

---

## Key Files & Components

| File | Purpose |
|------|---------|
| `frontend/src/app/globals.css` | All design system utilities, keyframes, premium effects |
| `frontend/src/app/layout.tsx` | Font loading (Cormorant Garamond + DM Sans) |
| `frontend/src/app/page.tsx` | Homepage — 11-section layout |
| `frontend/src/components/sections/StatsBand.tsx` | Digit-scramble stat cards |
| `frontend/src/components/sections/Testimonials.tsx` | VW T5 test data section |
| `frontend/src/components/sections/BlogPreview.tsx` | Server component, ISR blog preview |
| `frontend/src/components/sections/FinalCTA.tsx` | White CTA with corner brackets + arc vectors |
| `frontend/src/components/sections/Team.tsx` | Full team constellation (hierarchical) |
| `frontend/src/components/sections/TeamTeaser.tsx` | Homepage 9-avatar stack |
| `frontend/src/components/sections/Hero.tsx` | Sector-switching cinematic hero |
| `frontend/src/lib/constants.ts` | CONTACT_EMAIL, CONTACT_PHONE, API_BASE_URL, PRODUCTS |
| `frontend/src/lib/cart.tsx` | Cart context + `useCart` (localStorage, currency) |
| `frontend/src/lib/config.ts` | Feature flags — `COFFEE_SHOP_ENABLED` (coffee shop gate) |
| `frontend/src/lib/coffee-catalog.ts` | Shop catalogue: API-or-fallback, price formatting |
| `frontend/src/lib/fet-pricing.ts` | FET 4-tier pricing (UGX) + savings-calculator model |
| `frontend/src/lib/enquiry-schema.ts` | Product-aware enquiry question sets (edit here to add/change questions) |
| `scripts/generate_fet_pdfs.py` | Regenerates the FET download PDFs (reportlab) — no RRP/PII |
| `frontend/public/downloads/*` | Public FET PDFs — application guide + datasheet |
| `scripts/import_prospects.py` | Cleans the FET prospects xlsx → `backend/database/data/fet-prospects.json` |
| `scripts/import_seal_prospects.py` | Cleans `SEAL PROSPECTS SEAL.xlsx` → `seal-prospects.json` (124 rows, 9 verticals); prints rows needing a human look |
| `backend/app/Http/Controllers/Api/ProspectCampaignController.php` | Campaign create/progress/run/cancel (attachments encrypted via `SecureFile`) |
| `backend/app/Services/CampaignSender.php` | Batched campaign drain (per-campaign lock, resumable, marks prospects contacted) |
| `backend/app/Mail/ProspectOutreach.php` | Campaign email — from support, `{name}` personalisation, decrypts attachments in memory |
| `backend/config/campaigns.php` | Batch size, send throttle, attachment limits |
| `backend/app/Console/Commands/ImportProspects.php` | `php artisan prospects:import` — idempotent prospect loader |
| `backend/app/Http/Controllers/Api/ProspectController.php` | Admin prospects list / inline edit / CSV upload importer |
| `frontend/src/app/admin/prospects/page.tsx` | Prospects CRM UI (filters, search, inline edits, CSV import) |
| `backend/app/Http/Controllers/Api/BlogAdminController.php` | Admin blog CRUD (slug, publish, validation) |
| `frontend/src/components/admin/BlogEditor.tsx` | Markdown post editor (new + edit) |
| `backend/app/Models/Setting.php` | Key/value settings (cached defaults + `get/put`) |
| `backend/app/Support/{Audit,SecureFile}.php` | Audit-log writer; encrypt-at-rest helper for private uploads |
| `backend/app/Services/TwoFactorService.php` + `Middleware/RequireTokenAbility.php` | TOTP 2FA; token surface-scoping (`ability:admin/staff/customer`) |
| `frontend/src/lib/http.ts` + `components/{TwoFactorPanel,SessionsPanel}.tsx` | `authFetch` (token/cookie transport); 2FA + active-session widgets |
| `backend/app/Http/Controllers/Api/SettingsController.php` | Admin settings read/update |
| `frontend/src/app/admin/settings/page.tsx` | System settings screen (tax/currency/shipping/notifications) |
| `backend/app/Http/Controllers/Api/ProductAdminController.php` | Admin product catalogue CRUD (USD↔cents, slug) |
| `frontend/src/components/admin/ProductEditor.tsx` | Product editor (new + edit) |
| `backend/app/Http/Controllers/Api/CustomerController.php` | Aggregated customer directory (enquiries+orders+messages by email) + notes |
| `frontend/src/app/admin/customers/page.tsx` | Customer directory UI (history + internal note) |
| `backend/app/Http/Controllers/Api/UserAdminController.php` | Team user management (roles, password reset, lockout guards) |
| `frontend/src/app/admin/users/page.tsx` | Users & roles admin screen |
| `backend/app/Http/Controllers/Api/MediaController.php` | Media upload/list/delete (public disk, staff-only) |
| `frontend/src/app/admin/media/page.tsx` | Media library UI (upload, copy URL, delete) |
| `backend/app/Http/Controllers/Api/AccountController.php` | Customer portal API (orders/enquiries/profile/documents by email) |
| `frontend/src/lib/customer-auth.ts` | Customer portal auth (separate token) + register/login |
| `frontend/src/app/account/*` | Customer portal pages (dashboard, orders, enquiries, documents, profile) |
| `frontend/src/components/sections/FetCalculator.tsx` | FET savings calculator — fleet-aware (savings/payback/CO₂), 13.9%-anchored → enquiry |
| `frontend/src/components/sections/FetPricing.tsx` | Public FET full-line pricing guide (4 tiers) |
| `frontend/src/components/shop/ShopComingSoon.tsx` | Premium "retail launching soon" page (shown when coffee gated) |
| `frontend/src/components/shop/*` | ShopGrid, AddToCart, CartView, CheckoutView, CurrencyToggle |
| `backend/app/Http/Controllers/Api/OrderController.php` | Guest checkout — server-side price recompute |
| `backend/app/Contracts/PaymentGateway.php` | Payment provider interface (+ `Services/Payments/ManualGateway`) |
| `backend/config/payments.php` | `PAYMENT_DRIVER` selection |
| `backend/database/seeders/DatabaseSeeder.php` | Admin/ops accounts + coffee catalogue |
| `backend/app/Http/Controllers/Api/NewsletterController.php` | Subscribe (single opt-in, honeypot), token unsubscribe, admin subscriber list |
| `backend/app/Models/NewsletterSubscriber.php` | `email, status, token, source, locale, consent_ip, consent_at, unsubscribed_at` |
| `frontend/src/components/sections/NewsletterSignup.tsx` | Footer signup form → `/newsletter/subscribe` |
| `frontend/src/app/[locale]/unsubscribe/page.tsx` | Token-based unsubscribe confirmation page |
| `planning/04-brd-complete.md` | Business Requirements Document (signed off) |
| `planning/05-phase1-system-design.md` | System design + API contract |
| `planning/06-design-system.md` | Design system spec |

---

## PENDING — What Remains

### High Priority (Revenue-blocking)

1. **Live payment gateway** — pick Flutterwave/PayPal (or Stripe via foreign entity) once the business account exists; provider-agnostic skeleton already in place
2. ~~**Real transactional email provider**~~ ✅ Resend live in production (2026-06-15)
3. **Confirm coffee retail prices** — ⚠ **now gating the live shop.** Coffee retail is switched off (`COFFEE_SHOP_ENABLED = false`) until the team confirms real prices; current placeholders (UGX 38k/135k/82k) are not trusted. Once prices land: edit them in **`/admin/products`** (no code change), then flip the flag back on.
4. **WhatsApp Business** — enquiry/order notifications to Marketing team
5. ~~**Blog admin CRUD**~~ ✅ `/admin/blog` Markdown CMS. Team still needs to *write* the posts (below).

> Build history lives in `PROGRESS.md` + `planning/08-rebuild-progress-log.md`.

### Medium Priority

6. ~~**Contact page**~~ ✅ premium redesign, bilingual EN/SW (2026-06-08)
7. ~~**Customer portal**~~ ✅ `/account/*` — login, orders, enquiries, documents, profile (2026-06-04)
8. **Blog content** — team needs to write and publish posts
9. **Testimonials** — written client consent needed before publishing real quotes
10. **Coffee photos** — product photography pending
11. **SEAL/Coffee/Logistics videos** — for hero slides 2–4

### Operations / Pre-Launch

12. **Sentry** error monitoring
13. **UptimeRobot / BetterStack** uptime alerts
14. **Automated daily DB backups**
15. **CI/CD pipeline** (GitHub Actions)
16. ~~**Sitemap + robots.txt**~~ ✅ `app/sitemap.ts` + `app/robots.ts` (blocks /admin, /account, checkout)
17. ~~**Open Graph metadata**~~ ✅ branded OG/Twitter card site-wide (`app/opengraph-image.tsx`)
18. ~~Push `rebuild` branch to GitHub~~ ✅ done

### Lower Priority

19. Animation Waves 2–3 (swipe gestures, sticky mobile CTA)
20. Tone-of-voice guide (Marketing)
21. ~~Newsletter signup + GDPR unsubscribe~~ ✅ done — single opt-in footer form, consent IP/timestamp logged, token-based one-click unsubscribe page. **Collection-only**: subscribers accumulate but nothing reads/sends to the list yet (see item 22).
22. **Newsletter sending (MVP)** — planned next: (a) `/admin/newsletter` subscriber list page (route exists, no UI yet), (b) a compose/broadcast screen (Markdown editor, like the blog CMS) that emails everyone with `status=subscribed` via Resend, with a mandatory per-recipient unsubscribe link. Full campaign features (segments by locale/source, scheduling, open-rate analytics) deferred until subscriber volume justifies it.
23. Careers page

---

## Known Issues (Active — From Original Audit)

### Resolved (2026-06-04)
1. ~~Blog XSS~~ ✅ Markdown authored, sanitised server-side; API serves `content_html` only.
2. ~~File storage open to all logged-in users~~ ✅ `/admin/media` behind admin auth + `role:admin,ops`, type/size-validated.
3. ~~No sitemap or robots.txt~~ ✅ `app/sitemap.ts` + `app/robots.ts` + OG/Twitter image.
4. Exchange rate: live API + config fallback + admin manual override (`/admin/settings`) — ✅ improved

### Still open
5. No error or uptime monitoring
6. No automated data backups
7. No CI/CD pipeline

---

## Communication Rules

- Always write reports and updates in **business language** — outcomes, risks, revenue impact
- Never use technical jargon with Solomon or in stakeholder communications
- Email reports go to Solomon (To) with Ops and Marketing (CC)
- John sends from john@vitorra.org (Outlook) — Gmail MCP only reaches leojohnseyi@gmail.com
- When framing progress, lead with what it means for the customer and the business, not what was coded

---

## What "Production Ready" Looks Like for Vitorra

- Visitors immediately understand who Vitorra is, what it does, and why it matters
- The design commands the authority of a premium African holdings company
- Google can find and rank every page — driving organic enquiries without ad spend
- Customers can browse, enquire, and order without confusion
- The team is alerted to any issue before a customer notices it
- Business data is backed up and recoverable
- The platform can scale with business growth without an engineering rewrite
