<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AccountingController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuditController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BlogAdminController;
use App\Http\Controllers\Api\BlogController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\CareersController;
use App\Http\Controllers\Api\CompanyEventController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\EnquiryController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\ExecutiveController;
use App\Http\Controllers\Api\FetInstallationController;
use App\Http\Controllers\Api\DocumentRecipientController;
use App\Http\Controllers\Api\FetStockController;
use App\Http\Controllers\Api\FetTrialController;
use App\Http\Controllers\Api\FetTrialImportController;
use App\Http\Controllers\Api\FetTrialShareController;
use App\Http\Controllers\Api\GoogleAdsController;
use App\Http\Controllers\Api\WebAnalyticsController;
use App\Http\Controllers\Api\CampaignTrackController;
use App\Http\Controllers\Api\FinanceReceiptController;
use App\Http\Controllers\Api\MeetingController;
use App\Http\Controllers\Api\TeamsAdminController;
use App\Http\Controllers\Api\ReceiptScanController;
use App\Http\Controllers\Api\EmailDesignController;
use App\Http\Controllers\Api\LeadPriorityController;
use App\Http\Controllers\Api\MarketController;
use App\Http\Controllers\Api\MarketingCampaignController;
use App\Http\Controllers\Api\HolidayController;
use App\Http\Controllers\Api\InboundEmailController;
use App\Http\Controllers\Api\InstallmentController;
use App\Http\Controllers\Api\DocumentPreviewController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\QuotationController;
use App\Http\Controllers\Api\InvoicePaymentController;
use App\Http\Controllers\Api\PaymentReceiptController;
use App\Http\Controllers\Api\JobAdminController;
use App\Http\Controllers\Api\LeaveController;
use App\Http\Controllers\Api\LeaveFormController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\MonthlyReportController;
use App\Http\Controllers\Api\NewsletterController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PaymentHealthController;
use App\Http\Controllers\Api\ProductAdminController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProspectCampaignController;
use App\Http\Controllers\Api\ProspectController;
use App\Http\Controllers\Api\ReplyTemplateController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SupplierAdminController;
use App\Http\Controllers\Api\SupplierBillController;
use App\Http\Controllers\Api\SupplierController;
use App\Http\Controllers\Api\SalesDocumentController;
use App\Http\Controllers\Api\ContractController;
use App\Http\Controllers\Api\ContractSigningController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\CrmController;
use App\Http\Controllers\Api\DisplayController;
use App\Http\Controllers\Api\PeopleController;
use App\Http\Controllers\Api\UserAdminController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Vitorra API — public routes (no auth required)
|--------------------------------------------------------------------------
*/

// Products (public catalogue)
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{slug}', [ProductController::class, 'show']);
Route::get('/coffee/products', [ProductController::class, 'coffee']);

// Blog
// Claude-written drafts from scripts/push_blog_draft.py — drafts only, and only
// with the key from `php artisan blog:drafts-token` (checked in the controller).
Route::post('/blog/drafts', \App\Http\Controllers\Api\BlogDraftController::class)
    ->middleware(['auth:sanctum', 'throttle:20,1']);
// The same key turns the daily market briefing into switched-off drafts:
// an inactive Spotlight and an unsent campaign (scripts/push_marketing_drafts.py).
Route::middleware(['auth:sanctum', 'throttle:20,1'])->prefix('drafts')->group(function () {
    Route::post('/spotlight', [\App\Http\Controllers\Api\MarketingDraftController::class, 'spotlight']);
    Route::post('/campaign', [\App\Http\Controllers\Api\MarketingDraftController::class, 'campaign']);
});
Route::get('/blog/posts', [BlogController::class, 'index']);
Route::get('/blog/posts/{slug}', [BlogController::class, 'show']);
// Signed, expiring review link from the "Blog draft to review" email — shows the
// draft; publishing needs the button (POST), so mail link scanners can't publish.
Route::match(['get', 'post'], '/blog/review/{post}', \App\Http\Controllers\Api\BlogReviewController::class)
    ->middleware(['signed', 'throttle:30,1'])->name('blog.review');

// Forms — submit enquiry or contact message ('turnstile' = Cloudflare bot check,
// a no-op until TURNSTILE_SECRET_KEY is set).
Route::post('/enquiries', [EnquiryController::class, 'store'])->middleware('turnstile');
Route::post('/contact', [ContactController::class, 'store'])->middleware('turnstile');

// Careers — public job listings + two-step application (CV upload + AI prefill).
// The upload/apply endpoints are throttled (they hit a paid AI API + write files).
Route::get('/careers/openings', [CareersController::class, 'index']);
Route::get('/careers/openings/{slug}', [CareersController::class, 'show']);
Route::middleware('throttle:15,1')->group(function () {
    // 'extract' (AI prefill) runs before the widget is solved, so it is not
    // gated; the final submissions are.
    Route::post('/careers/extract', [CareersController::class, 'extractCv']);
    Route::post('/careers/apply', [CareersController::class, 'apply'])->middleware('turnstile');
    // Supplier self-onboarding (public, throttled — accepts file uploads).
    Route::post('/suppliers/onboard', [SupplierController::class, 'onboard'])->middleware('turnstile');
});

// Newsletter — public signup + token-based unsubscribe (GDPR)
Route::post('/newsletter/subscribe', [NewsletterController::class, 'subscribe'])->middleware('turnstile');
Route::post('/newsletter/unsubscribe', [NewsletterController::class, 'unsubscribe']);

// Orders — guest checkout + confirmation lookup by reference
Route::post('/orders', [OrderController::class, 'store']);
// Africa's Talking voice callback for the Vitorra number (secret in the path; off until configured).
// Answer buttons on a phone alert for a visitor at reception (a signed link for one person).
Route::post('/reception/answer/{visit}/{user}/{answer}', [\App\Http\Controllers\Api\ReceptionController::class, 'answerSigned'])->name('reception.answer')->middleware(['signed', 'throttle:30,1']);
Route::post('/telephony/voice/{secret}', [\App\Http\Controllers\Api\TelephonyController::class, 'voice'])->middleware('throttle:240,1');
Route::post('/orders/reserve', [OrderController::class, 'reserve']);
// Varta battery shop: approved prices + guest checkout (ex-works Kampala).
Route::get('/varta/prices', [\App\Http\Controllers\Api\VartaShopController::class, 'prices'])->middleware('throttle:120,1');
Route::post('/varta/orders', [\App\Http\Controllers\Api\VartaShopController::class, 'order'])->middleware('throttle:10,1');
Route::get('/orders/{reference}', [OrderController::class, 'show']);
// Reviews: one per order after fitting/collection, approved by staff, public once 5 exist.
Route::post('/orders/{reference}/review', [\App\Http\Controllers\Api\ReviewController::class, 'store'])->middleware('throttle:10,1');
Route::get('/reviews', [\App\Http\Controllers\Api\ReviewController::class, 'index'])->middleware('throttle:120,1');

// Payments — initiate payment for an order + provider webhooks (gateway-agnostic)
Route::post('/orders/{reference}/pay', [PaymentController::class, 'pay']);
Route::get('/orders/{reference}/payment-status', [PaymentController::class, 'status']);
Route::post('/payments/webhook/{provider}', [PaymentController::class, 'webhook']);

// Shared inbox, Phase B — inbound email capture (default-off; see config/mail.php).
Route::post('/webhooks/email/inbound', [InboundEmailController::class, 'handle']);

// Public, token-gated "view & pay your invoice" (link lives in the invoice email)
Route::get('/invoices/pay/{token}', [InvoicePaymentController::class, 'show']);
Route::post('/invoices/pay/{token}', [InvoicePaymentController::class, 'pay']);
Route::get('/invoices/pay/{token}/status', [InvoicePaymentController::class, 'status']);

// Public, one-time contract signing link (emailed to the client). No login;
// the link is the credential, expires after 48 hours and works once.
Route::middleware('throttle:30,1')->group(function () {
    Route::get('/contracts/sign/{token}', [ContractSigningController::class, 'show']);
    Route::get('/contracts/sign/{token}/pdf', [ContractSigningController::class, 'pdf']);
    Route::post('/contracts/sign/{token}', [ContractSigningController::class, 'sign']);
    Route::post('/contracts/sign/{token}/decline', [ContractSigningController::class, 'decline']);
});

// Public, token-gated read-only view of a client's own FET trial. No login:
// clients keep sending their export and get a link back.
Route::get('/trials/review/{token}', [FetTrialShareController::class, 'review']);
Route::get('/trials/{token}', [FetTrialShareController::class, 'show']);
Route::get('/trials/{token}/pdf', [FetTrialShareController::class, 'pdf']);

// Campaign tracking, hit from inside emails: open pixel, signed click
// redirect, and unsubscribe (GET confirms, POST unsubscribes).
Route::middleware('throttle:240,1')->prefix('t')->group(function () {
    Route::get('/o/{token}.gif', [CampaignTrackController::class, 'open'])->where('token', '[A-Za-z0-9]{32}');
    Route::get('/c/{token}', [CampaignTrackController::class, 'click'])->where('token', '[A-Za-z0-9]{32}');
    Route::get('/u/{token}', [CampaignTrackController::class, 'unsubscribePage'])->where('token', '[A-Za-z0-9]{32}');
    Route::post('/u/{token}', [CampaignTrackController::class, 'unsubscribe'])->where('token', '[A-Za-z0-9]{32}');
});

// Receipt scanning from a phone: the 30-minute link in the QR code is the key.
Route::middleware('throttle:90,1')->group(function () {
    Route::get('/scan/{token}', [ReceiptScanController::class, 'show'])->where('token', '[A-Za-z0-9]{40}');
    Route::post('/scan/{token}', [ReceiptScanController::class, 'upload'])->where('token', '[A-Za-z0-9]{40}');
});

// Google's browser redirect after an admin presses "Connect Google Ads".
// Public by necessity; the single-use state minted by /admin/google-ads/connect
// is what ties it to that admin.
Route::get('/google-ads/oauth/callback', [GoogleAdsController::class, 'callback'])->middleware('throttle:20,1');

// Live exchange rate (cached 1 hr; falls back to config if API key not set)
Route::get('/exchange-rate', [ExchangeRateController::class, 'show']);
// Public FET stock status for the website catalogue (in stock / low / to order, never full counts).
Route::get('/fet/availability', [FetStockController::class, 'availability'])->middleware('throttle:120,1');
// The light lead step on the FET pages: email the Buyer's Pack, log an FET lead.
Route::post('/fet/buyers-pack', [\App\Http\Controllers\Api\FetBuyersPackController::class, 'store'])->middleware(['turnstile', 'throttle:6,1']);
// The lead form on /websites (Vitorra Digital starter websites): a free preview request.
Route::post('/websites/preview', [\App\Http\Controllers\Api\WebsitePreviewController::class, 'store'])->middleware(['turnstile', 'throttle:6,1']);
// The current spotlight message for the homepage / FET page.
Route::get('/spotlight', [\App\Http\Controllers\Api\SpotlightController::class, 'current'])->middleware('throttle:120,1');
// Reception / street screen: what to show beyond its built-in story (the welcome).
Route::get('/display', [DisplayController::class, 'show'])->middleware('throttle:60,1');
Route::get('/display/adverts', [\App\Http\Controllers\Api\ScreenAdController::class, 'onAir'])->middleware('throttle:60,1');
// The connected street screen reporting that it is alive, and each paid advert it played.
Route::post('/display/heartbeat', [\App\Http\Controllers\Api\ScreenDeviceController::class, 'heartbeat'])->middleware('throttle:10,1');
Route::post('/display/plays', [\App\Http\Controllers\Api\ScreenDeviceController::class, 'play'])->middleware('throttle:120,1');

// Advertising on the street screen. Hidden until SCREEN_ADS_ENABLED (see config/screen_ads.php).
Route::prefix('screen-ads')->controller(\App\Http\Controllers\Api\ScreenAdController::class)->group(function () {
    Route::get('/pricing', 'pricing')->middleware('throttle:60,1');
    Route::post('/bookings', 'store')->middleware(['turnstile', 'throttle:6,1']);
    Route::get('/bookings/{token}', 'show')->middleware('throttle:30,1');
    Route::post('/bookings/{token}/proof', 'proof')->middleware('throttle:10,1');
});

/*
|--------------------------------------------------------------------------
| Auth
|--------------------------------------------------------------------------
*/
// Face ID / passkey sign-in (staff): its own per-IP limit, so an office sharing one
// internet address isn't held up by password sign-ins (and the reverse).
Route::middleware('throttle:passkey-login')->group(function () {
    Route::post('/auth/passkey/options', [AuthController::class, 'passkeyOptions']);
    Route::post('/auth/passkey/login', [AuthController::class, 'passkeyLogin']);
});
// Throttled to blunt password-guessing / credential-stuffing (per IP).
Route::middleware('throttle:8,1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login']);
    // Sign in from the Vitorra tab inside Microsoft Teams (Entra SSO,
    // verified server-side). Same per-IP limit as password sign-in.
    Route::post('/auth/teams', [AuthController::class, 'teams']);
    Route::post('/auth/register', [AuthController::class, 'register']);
});

// Forgot/reset password — for someone locked out entirely (doesn't know their
// current password, so /auth/password below isn't reachable). Throttled
// separately and more tightly: each request triggers an email send.
Route::middleware('throttle:5,1')->group(function () {
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/password', [AuthController::class, 'changePassword']);
    Route::put('/auth/signature', [AuthController::class, 'updateSignature']);

    // Self-service app-based two-factor (enrol / confirm / disable).
    Route::post('/auth/2fa/setup', [TwoFactorController::class, 'setup']);
    Route::post('/auth/2fa/confirm', [TwoFactorController::class, 'confirm']);
    Route::post('/auth/2fa/disable', [TwoFactorController::class, 'disable']);

    // Active sessions (signed-in devices) — list + revoke.
    // Face ID devices (Profile).
    Route::middleware(['role:admin,ops', 'ability:admin'])->group(function () { // console sign-ins only
        Route::get('/auth/passkeys', [\App\Http\Controllers\Api\PasskeyController::class, 'index']);
        Route::post('/auth/passkeys/options', [\App\Http\Controllers\Api\PasskeyController::class, 'options'])->middleware('throttle:passkey-setup');
        Route::post('/auth/passkeys', [\App\Http\Controllers\Api\PasskeyController::class, 'store'])->middleware('throttle:passkey-setup');
        Route::delete('/auth/passkeys/{id}', [\App\Http\Controllers\Api\PasskeyController::class, 'destroy']);
    });
    Route::get('/auth/sessions', [AuthController::class, 'sessions']);
    Route::delete('/auth/sessions/{id}', [AuthController::class, 'revokeSession']);
    Route::post('/auth/sessions/revoke-others', [AuthController::class, 'revokeOtherSessions']);

    // In-portal notification bar — works the same from admin or staff, since
    // both authenticate the same underlying user account.
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    // Console alerts in the browser (Web Push) and which kinds each person wants.
    Route::get('/alerts/settings', [\App\Http\Controllers\Api\AlertController::class, 'settings'])->middleware('role:admin,ops');
    Route::put('/alerts/prefs', [\App\Http\Controllers\Api\AlertController::class, 'prefs'])->middleware('role:admin,ops');
    Route::post('/alerts/subscribe', [\App\Http\Controllers\Api\AlertController::class, 'subscribe'])->middleware(['role:admin,ops', 'throttle:20,1']);
    Route::post('/alerts/unsubscribe', [\App\Http\Controllers\Api\AlertController::class, 'unsubscribe'])->middleware('role:admin,ops');
    Route::post('/alerts/test', [\App\Http\Controllers\Api\AlertController::class, 'test'])->middleware(['role:admin,ops', 'throttle:6,1']);

    /*
    |----------------------------------------------------------------------
    | Customer self-service portal (any authenticated user)
    |----------------------------------------------------------------------
    */
    Route::middleware('ability:customer')->prefix('account')->group(function () {
        Route::get('/orders', [AccountController::class, 'orders']);
        Route::get('/orders/{reference}', [AccountController::class, 'order']);
        Route::patch('/orders/{reference}/installation', [AccountController::class, 'updateInstallation']);
        // Pay a due installment online (Flutterwave) + reconcile after returning.
        Route::post('/installments/{installment}/pay-online', [AccountController::class, 'payInstallmentOnline']);
        Route::get('/orders/{reference}/installment-status', [AccountController::class, 'installmentStatus']);
        Route::get('/enquiries', [AccountController::class, 'enquiries']);
        // Messages — the customer's own reply thread with Vitorra staff.
        Route::get('/communications', [AccountController::class, 'communications']);
        Route::post('/communications', [AccountController::class, 'sendCommunication']);
        Route::post('/communications/read-all', [AccountController::class, 'markCommunicationsRead']);
        Route::get('/communications/{communication}/attachments/{index}', [AccountController::class, 'downloadCommunicationAttachment']);
        // FET proven-savings: see your installations, log fill-ups, get a certificate.
        Route::get('/fet', [AccountController::class, 'fetInstallations']);
        Route::get('/fet/{reference}', [AccountController::class, 'fetInstallation']);
        Route::post('/fet/{reference}/logs', [AccountController::class, 'fetLog']);
        Route::get('/fet/{reference}/certificate', [AccountController::class, 'fetCertificate']);
        Route::get('/documents', [AccountController::class, 'documents']);
        Route::get('/profile', [AccountController::class, 'profile']);
        Route::put('/profile', [AccountController::class, 'updateProfile']);
    });

    /*
    |----------------------------------------------------------------------
    | Staff self-service portal (all team members: admin, ops, employee)
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:admin,ops,employee', 'ability:staff'])->prefix('staff')->group(function () {
        Route::get('/me', [StaffController::class, 'me']);
        Route::get('/team', [StaffController::class, 'team']);
        Route::get('/directory', [StaffController::class, 'directory']);
        Route::put('/profile', [StaffController::class, 'updateProfile']);
        Route::get('/calendar', [PeopleController::class, 'staffCalendar']);
        Route::get('/announcements', [PeopleController::class, 'staffAnnouncements']);
        // Teams meetings visible to this person (company-wide + their department).
        Route::get('/meetings', [MeetingController::class, 'index']);
        Route::get('/documents', [StaffController::class, 'documents']);
        Route::get('/documents/{document}/download', [StaffController::class, 'download']);

        // Leave — apply, track, and (for supervisors/HR) review.
        Route::get('/leave', [LeaveController::class, 'index']);
        Route::get('/leave/preview', [LeaveController::class, 'preview']);
        Route::get('/leave/form', [LeaveFormController::class, 'mine']);
        Route::get('/leave/{leave}/form', [LeaveFormController::class, 'mineForRequest']);
        Route::get('/leave/pending', [LeaveController::class, 'pending']);
        Route::post('/leave', [LeaveController::class, 'store']);
        Route::post('/leave/{leave}/cancel', [LeaveController::class, 'cancel']);
        Route::post('/leave/{leave}/decision', [LeaveController::class, 'decision']);
        Route::get('/leave/{leave}/note', [LeaveController::class, 'downloadNote']);
        Route::get('/holidays', [LeaveController::class, 'holidays']);

        // Monthly work reports — author your own; review your team's.
        Route::get('/reports', [MonthlyReportController::class, 'index']);
        Route::get('/reports/team', [MonthlyReportController::class, 'team']);
        Route::post('/reports', [MonthlyReportController::class, 'upsert']);
        Route::post('/reports/{report}/review', [MonthlyReportController::class, 'review']);
    });

    /*
    |----------------------------------------------------------------------
    | Admin routes (ops + admin roles only)
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:admin,ops', 'ability:admin'])->prefix('admin')->group(function () {
        // Dashboard — every staff member sees this.
        Route::get('/stats', [AdminController::class, 'stats']);
        Route::get('/alerts', [AdminController::class, 'alerts']);
        Route::get('/overview/operations', [\App\Http\Controllers\Api\OverviewController::class, 'operations']);

        // Teams meetings (join links from Teams/Outlook). Admin + ops add them;
        // the creator or an admin edits (checked in the controller).
        Route::get('/meetings', [MeetingController::class, 'index']);
        Route::get('/display', [DisplayController::class, 'show']);
        Route::put('/display/welcome', [DisplayController::class, 'updateWelcome'])->middleware('throttle:30,1');
        Route::put('/display/copy', [DisplayController::class, 'updateCopy'])->middleware(['perm:screen_ads', 'throttle:30,1']);
        Route::put('/display/logo', [DisplayController::class, 'updateLogo'])->middleware(['perm:screen_ads', 'throttle:30,1']);
        // Screen editor: Vitorra's own videos and designs, and the running order.
        Route::middleware('perm:screen_ads')->controller(\App\Http\Controllers\Api\ScreenMediaController::class)->group(function () {
            Route::get('/screen-media', 'index');
            Route::post('/screen-media', 'store');
            Route::patch('/screen-media/{media}', 'update');
            Route::delete('/screen-media/{media}', 'destroy');
            Route::put('/display/programme', 'programmeUpdate');
        });
        Route::post('/meetings', [MeetingController::class, 'store']);
        Route::patch('/meetings/{meeting}', [MeetingController::class, 'update']);
        Route::delete('/meetings/{meeting}', [MeetingController::class, 'destroy']);

        // Operational modules — each gated by the staff member's permissions.
        // Street-screen bookings: Finance moves the money, the screen's owners decide what runs.
        Route::prefix('screen-ads')->controller(\App\Http\Controllers\Api\ScreenAdAdminController::class)->group(function () {
            Route::middleware('perm:screen_ads,accounting')->group(function () {
                Route::get('/', 'index');
                Route::get('/inventory', 'inventory');
                Route::get('/{booking}/proof', 'proof');
                Route::get('/{booking}/report', 'report');
                Route::get('/{booking}/report.csv', 'reportCsv');
            });
            Route::middleware('perm:accounting')->group(function () {
                Route::post('/{booking}/confirm-payment', 'confirmPayment');
                Route::post('/{booking}/refunded', 'refunded');
            });
            Route::middleware('perm:screen_ads')->group(function () {
                Route::post('/{booking}/approve', 'approve');
                Route::post('/{booking}/reject', 'reject');
                Route::post('/{booking}/cancel', 'cancel');
                Route::post('/{booking}/extend', 'extend');
                Route::patch('/{booking}/video', 'video');
                Route::post('/screen-key', 'screenKey');
                Route::post('/downtime', 'downtimeAdd');
                Route::patch('/downtime/{downtime}', 'downtimeNote');
            });
        });

        Route::middleware('perm:enquiries')->group(function () {
            Route::get('/enquiries', [AdminController::class, 'enquiries']);
            Route::get('/enquiries/assignable-users', [AdminController::class, 'assignableUsers']);
            Route::get('/enquiries/export', [AdminController::class, 'exportEnquiries']);
            Route::patch('/enquiries/{enquiry}', [AdminController::class, 'updateEnquiry']);
            Route::post('/enquiries/{enquiry}/convert', [AdminController::class, 'convertEnquiryToOrder']);
        });
        Route::middleware('perm:messages')->group(function () {
            Route::get('/messages', [AdminController::class, 'messages']);
            Route::patch('/messages/{message}/read', [AdminController::class, 'markRead']);
        });
        Route::middleware('perm:orders')->group(function () {
            Route::get('/reviews', [\App\Http\Controllers\Api\ReviewController::class, 'adminIndex']);
            Route::patch('/reviews/{review}', [\App\Http\Controllers\Api\ReviewController::class, 'moderate']);
            Route::get('/orders', [AdminController::class, 'orders']);
            Route::patch('/orders/{order}', [AdminController::class, 'updateOrder']);
            // B2B installments — pay-in-parts plans recorded against an order.
            Route::get('/orders/{order}/installments', [InstallmentController::class, 'show']);
            Route::post('/orders/{order}/installments', [InstallmentController::class, 'store']);
            Route::delete('/orders/{order}/installments', [InstallmentController::class, 'destroy']);
            Route::post('/installments/{installment}/pay', [InstallmentController::class, 'pay']);
            Route::post('/installments/{installment}/unpay', [InstallmentController::class, 'unpay']);
        });
        // FET proven-savings — installations + fuel logs + measured savings.
        Route::middleware('perm:fet')->group(function () {
            Route::get('/fet', [FetInstallationController::class, 'index']);
            Route::post('/fet', [FetInstallationController::class, 'store']);
            Route::get('/fet/{installation}', [FetInstallationController::class, 'show']);
            Route::match(['put', 'patch'], '/fet/{installation}', [FetInstallationController::class, 'update']);
            Route::delete('/fet/{installation}', [FetInstallationController::class, 'destroy']);
            Route::get('/fet/{installation}/certificate', [FetInstallationController::class, 'certificate']);
            Route::post('/fet/{installation}/logs', [FetInstallationController::class, 'storeLog']);
            Route::delete('/fet/{installation}/logs/{log}', [FetInstallationController::class, 'destroyLog']);
        });
        /*
         * Client FET trials — the pre-sale proof loop. Separate module from
         * `fet` above: marketing runs the trials and has this by default, while
         * `fet` is operations' post-sale savings record.
         */
        Route::middleware('perm:fet_trials')->group(function () {
            Route::get('/fet-trials', [FetTrialController::class, 'index']);
            Route::post('/fet-trials', [FetTrialController::class, 'store']);
            Route::get('/fet-trials/{trial}', [FetTrialController::class, 'show']);
            Route::match(['put', 'patch'], '/fet-trials/{trial}', [FetTrialController::class, 'update']);
            Route::delete('/fet-trials/{trial}', [FetTrialController::class, 'destroy']);
            Route::post('/fet-trials/{trial}/revalidate', [FetTrialController::class, 'revalidate']);

            // Trips
            Route::post('/fet-trials/{trial}/trips', [FetTrialController::class, 'storeTrip']);
            Route::match(['put', 'patch'], '/fet-trials/{trial}/trips/{trip}', [FetTrialController::class, 'updateTrip']);
            Route::delete('/fet-trials/{trial}/trips/{trip}', [FetTrialController::class, 'destroyTrip']);
            Route::post('/fet-trials/{trial}/trips/{trip}/status', [FetTrialController::class, 'setTripStatus']);

            // Data-quality findings
            Route::post('/fet-trials/{trial}/flags/{flag}/resolve', [FetTrialController::class, 'resolveFlag']);
            Route::post('/fet-trials/{trial}/flags/{flag}/reopen', [FetTrialController::class, 'reopenFlag']);

            // Import the client's own export: preview, adjust, then commit.
            Route::get('/fet-trials/{trial}/imports', [FetTrialImportController::class, 'index']);
            Route::post('/fet-trials/{trial}/imports/preview', [FetTrialImportController::class, 'preview']);
            Route::post('/fet-trials/{trial}/imports/repreview', [FetTrialImportController::class, 'repreview']);
            Route::post('/fet-trials/{trial}/imports/commit', [FetTrialImportController::class, 'commit']);

            // Closing the deal — a win creates the post-sale installation and
            // carries the trial's measured baseline into it.
            Route::post('/fet-trials/{trial}/outcome', [FetTrialController::class, 'outcome']);
            Route::post('/fet-trials/{trial}/reopen', [FetTrialController::class, 'reopen']);

            // Client-facing output
            Route::get('/fet-trials/{trial}/report', [FetTrialController::class, 'pdf']);
            Route::get('/fet-trials/{trial}/spreadsheet', [FetTrialController::class, 'spreadsheet']);
            Route::get('/fet-trials/{trial}/csv', [FetTrialController::class, 'csv']);

            // Read-only client link
            Route::post('/fet-trials/{trial}/share', [FetTrialController::class, 'share']);
            Route::delete('/fet-trials/{trial}/share', [FetTrialController::class, 'revokeShare']);
            Route::post('/fet-trials/{trial}/review-link', [FetTrialController::class, 'reviewLink']);
            Route::delete('/fet-trials/{trial}/review-link', [FetTrialController::class, 'revokeReviewLink']);
        });
        // Front desk: the reception tablet, the visitors book, and the Sales side of a visitor.
        Route::middleware('perm:reception')->prefix('reception')->group(function () {
            Route::get('/today', [\App\Http\Controllers\Api\ReceptionController::class, 'today']);
            Route::get('/lookup', [\App\Http\Controllers\Api\ReceptionController::class, 'lookup'])->middleware('throttle:60,1');
            Route::get('/staff', [\App\Http\Controllers\Api\ReceptionController::class, 'staff']);
            Route::post('/visits', [\App\Http\Controllers\Api\ReceptionController::class, 'checkIn'])->middleware('throttle:60,1');
            Route::get('/visits/{visit}', [\App\Http\Controllers\Api\ReceptionController::class, 'show']);
            Route::patch('/visits/{visit}', [\App\Http\Controllers\Api\ReceptionController::class, 'update']);
            Route::post('/visits/{visit}/realert', [\App\Http\Controllers\Api\ReceptionController::class, 'realert'])->middleware('throttle:20,1');
            Route::post('/visits/{visit}/met', [\App\Http\Controllers\Api\ReceptionController::class, 'met']);
            Route::post('/visits/{visit}/left', [\App\Http\Controllers\Api\ReceptionController::class, 'left']);
            Route::get('/slots', [\App\Http\Controllers\Api\ReceptionController::class, 'slots']);
            Route::post('/bookings', [\App\Http\Controllers\Api\ReceptionController::class, 'storeBooking']);
            Route::post('/bookings/{booking}/cancel', [\App\Http\Controllers\Api\ReceptionController::class, 'cancelBooking']);
        });
        Route::middleware('perm:reception,enquiries')->get('/reception/book', [\App\Http\Controllers\Api\ReceptionController::class, 'book']);
        Route::middleware('perm:reception,enquiries')->get('/reception/bookings', [\App\Http\Controllers\Api\ReceptionController::class, 'bookings']);
        Route::get('/reception/mine', [\App\Http\Controllers\Api\ReceptionController::class, 'mine']);
        Route::post('/reception/visits/{visit}/answer', [\App\Http\Controllers\Api\ReceptionController::class, 'answer'])->middleware('throttle:30,1');
        Route::post('/reception/visits/{visit}/met-by-me', [\App\Http\Controllers\Api\ReceptionController::class, 'metByMe']);
        Route::middleware('role:admin')->group(function () {
            Route::get('/reception/settings', [\App\Http\Controllers\Api\ReceptionController::class, 'settings']);
            Route::put('/reception/settings', [\App\Http\Controllers\Api\ReceptionController::class, 'saveSettings']);
        });
        // Phone line: call log, click to call, settings (admin only for settings).
        Route::middleware('perm:enquiries,customers')->group(function () {
            Route::get('/calls', [\App\Http\Controllers\Api\CallController::class, 'index']);
            Route::get('/calls/line', [\App\Http\Controllers\Api\CallController::class, 'line']);
            Route::post('/calls/dial', [\App\Http\Controllers\Api\CallController::class, 'dial'])->middleware('throttle:20,1');
            Route::post('/calls/{call}/done', [\App\Http\Controllers\Api\CallController::class, 'done']);
        });
        Route::middleware('role:admin')->group(function () {
            Route::get('/telephony/settings', [\App\Http\Controllers\Api\CallController::class, 'settings']);
            Route::put('/telephony/settings', [\App\Http\Controllers\Api\CallController::class, 'saveSettings']);
        });
        Route::middleware('perm:prospects')->group(function () {
            Route::get('/prospects', [ProspectController::class, 'index']);
            Route::get('/prospects/export', [ProspectController::class, 'export']);
            Route::post('/prospects/import', [ProspectController::class, 'import']);
            Route::get('/prospects/import-template', [ProspectController::class, 'importTemplate']);
            Route::post('/prospects', [ProspectController::class, 'store']);
            Route::post('/prospects/{prospect}/convert', [ProspectController::class, 'convert']);
            Route::patch('/prospects/bulk', [ProspectController::class, 'bulk']);
            Route::patch('/prospects/{prospect}', [ProspectController::class, 'update']);

            // Bulk outreach campaigns (sent in batches from the support address)
            Route::get('/prospect-campaigns/test-recipients', [ProspectCampaignController::class, 'testRecipients']);
            Route::post('/prospect-campaigns/preview', [ProspectCampaignController::class, 'preview']);
            Route::post('/prospect-campaigns/test', [ProspectCampaignController::class, 'test']);
            Route::get('/prospect-campaigns', [ProspectCampaignController::class, 'index']);
            Route::post('/prospect-campaigns', [ProspectCampaignController::class, 'store']);
            Route::get('/prospect-campaigns/{campaign}', [ProspectCampaignController::class, 'show']);
            Route::post('/prospect-campaigns/{campaign}/run', [ProspectCampaignController::class, 'run']);
            Route::post('/prospect-campaigns/{campaign}/cancel', [ProspectCampaignController::class, 'cancel']);

            // Marketing: markets, the template designer, designed campaigns
            // (test to support before sending), the scorer and lead priorities.
            Route::prefix('marketing')->group(function () {
                Route::get('/markets', [MarketController::class, 'index']);
                Route::post('/markets', [MarketController::class, 'store']);
                Route::post('/markets/build', [MarketController::class, 'build'])->middleware('throttle:6,1');
                Route::patch('/markets/{market}', [MarketController::class, 'update']);
                Route::delete('/markets/{market}', [MarketController::class, 'destroy']);
                Route::get('/markets/{market}/members', [MarketController::class, 'members']);
                Route::post('/markets/{market}/members', [MarketController::class, 'addMembers']);
                Route::post('/markets/{market}/contacts', [MarketController::class, 'addContact']);
                Route::post('/markets/{market}/remove', [MarketController::class, 'removeMembers']);
                Route::post('/markets/{market}/move', [MarketController::class, 'move']);

                Route::get('/designs', [EmailDesignController::class, 'index']);
                Route::post('/designs', [EmailDesignController::class, 'store']);
                Route::post('/designs/render', [EmailDesignController::class, 'render'])->middleware('throttle:120,1');
                Route::post('/designs/upload', [EmailDesignController::class, 'upload']);
                Route::get('/designs/{design}', [EmailDesignController::class, 'show']);
                Route::put('/designs/{design}', [EmailDesignController::class, 'update']);
                Route::delete('/designs/{design}', [EmailDesignController::class, 'destroy']);

                Route::get('/campaigns', [MarketingCampaignController::class, 'index']);
                Route::post('/campaigns', [MarketingCampaignController::class, 'store']);
                Route::get('/campaigns/{campaign}', [MarketingCampaignController::class, 'show']);
                Route::patch('/campaigns/{campaign}', [MarketingCampaignController::class, 'update']);
                Route::delete('/campaigns/{campaign}', [MarketingCampaignController::class, 'destroy']);
                Route::get('/campaigns/{campaign}/audience', [MarketingCampaignController::class, 'audience']);
                Route::post('/campaigns/{campaign}/test', [MarketingCampaignController::class, 'test'])->middleware('throttle:10,1');
                Route::post('/campaigns/{campaign}/send', [MarketingCampaignController::class, 'send']);
                Route::get('/campaigns/{campaign}/report', [MarketingCampaignController::class, 'report']);

                Route::get('/priorities', [LeadPriorityController::class, 'index']);
                Route::post('/priorities/recalculate', [LeadPriorityController::class, 'recalculate'])->middleware('throttle:6,1');
            });
        });
        Route::middleware('perm:products')->group(function () {
            Route::get('/products', [ProductAdminController::class, 'index']);
            Route::post('/products', [ProductAdminController::class, 'store']);
            Route::get('/products/{product}', [ProductAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/products/{product}', [ProductAdminController::class, 'update']);
            Route::delete('/products/{product}', [ProductAdminController::class, 'destroy']);
        });
        // CRM activity log, customer timeline and the salesperson's "Today" —
        // for Sales (customers) and Marketing (prospects) alike.
        Route::middleware('perm:customers,prospects')->prefix('crm')->group(function () {
            Route::get('/today', [CrmController::class, 'today']);
            Route::get('/timeline', [CrmController::class, 'timeline']);
            Route::post('/activities', [CrmController::class, 'storeActivity'])->middleware('throttle:120,1');
            Route::delete('/activities/{activity}', [CrmController::class, 'destroyActivity']);
        });
        Route::middleware('perm:customers')->group(function () {
            Route::get('/customers', [CustomerController::class, 'index']);
            Route::get('/customers/export', [CustomerController::class, 'export']);
            Route::get('/customers/detail', [CustomerController::class, 'detail']);
            Route::put('/customers/note', [CustomerController::class, 'saveNote']);
            Route::put('/customers/info', [CustomerController::class, 'updateInfo']);
            Route::put('/customers/tags', [CustomerController::class, 'updateTags']);
            Route::put('/customers/pipeline', [CustomerController::class, 'updatePipeline']);
            Route::put('/customers/deal', [CrmController::class, 'updateDeal']);
            Route::get('/crm/forecast', [CrmController::class, 'forecast']);
            Route::post('/communications', [CustomerController::class, 'sendReply']);
            Route::get('/communications/{communication}/attachments/{index}', [CustomerController::class, 'downloadCommunicationAttachment']);
            // Reply templates
            Route::get('/templates', [ReplyTemplateController::class, 'index']);
            Route::post('/templates', [ReplyTemplateController::class, 'store']);
            Route::match(['put', 'patch'], '/templates/{template}', [ReplyTemplateController::class, 'update']);
            Route::delete('/templates/{template}', [ReplyTemplateController::class, 'destroy']);
        });
        Route::middleware('perm:media')->group(function () {
            Route::get('/media', [MediaController::class, 'index']);
            Route::post('/media', [MediaController::class, 'store']);
            Route::delete('/media/{media}', [MediaController::class, 'destroy']);
        });
        Route::middleware('perm:newsletter')->group(function () {
            Route::get('/newsletter/subscribers', [NewsletterController::class, 'index']);
            Route::post('/newsletter/broadcast', [NewsletterController::class, 'broadcast']);
            Route::get('/newsletter/broadcasts', [NewsletterController::class, 'broadcasts']);
        });
        Route::middleware('perm:tasks')->group(function () {
            Route::get('/tasks', [TaskController::class, 'index']);
            Route::get('/tasks/stats', [TaskController::class, 'stats']);
            Route::post('/tasks', [TaskController::class, 'store']);
            Route::match(['put', 'patch'], '/tasks/{task}', [TaskController::class, 'update']);
            Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
        });
        Route::middleware('perm:blog')->group(function () {
            // Spotlights — the dated "what's new" message on the homepage and FET page.
            Route::get('/spotlights', [\App\Http\Controllers\Api\SpotlightController::class, 'index']);
            Route::post('/spotlights', [\App\Http\Controllers\Api\SpotlightController::class, 'store']);
            Route::patch('/spotlights/{spotlight}', [\App\Http\Controllers\Api\SpotlightController::class, 'update']);
            Route::delete('/spotlights/{spotlight}', [\App\Http\Controllers\Api\SpotlightController::class, 'destroy']);
            Route::get('/blog/posts', [BlogAdminController::class, 'index']);
            Route::post('/blog/posts', [BlogAdminController::class, 'store']);
            Route::get('/blog/posts/{post}', [BlogAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/blog/posts/{post}', [BlogAdminController::class, 'update']);
            Route::post('/blog/posts/{post}/request-review', [BlogAdminController::class, 'requestReview']);
            Route::delete('/blog/posts/{post}', [BlogAdminController::class, 'destroy']);
        });
        // People / HR — leave overview & review, public holidays, company events.
        Route::middleware('perm:people')->group(function () {
            Route::get('/people/overview', [PeopleController::class, 'overview']);
            Route::get('/people/employees', [PeopleController::class, 'employees']);
            Route::patch('/people/employees/{user}', [PeopleController::class, 'updateEmployee']);
            Route::get('/people/calendar', [PeopleController::class, 'calendar']);
            Route::get('/people/leave-tracker', [PeopleController::class, 'tracker']);
            Route::get('/people/leave-tracker/export', [PeopleController::class, 'trackerExport']);
            Route::get('/people/employees/{user}/leave-form', [LeaveFormController::class, 'forEmployee']);
            Route::get('/leave/{leave}/form', [LeaveFormController::class, 'forRequest']);
            Route::post('/people/leave-record', [LeaveController::class, 'record']);
            Route::delete('/people/leave-record/{leave}', [LeaveController::class, 'unrecord']);
            Route::get('/announcements', [PeopleController::class, 'announcements']);
            Route::post('/announcements', [PeopleController::class, 'storeAnnouncement']);
            Route::patch('/announcements/{announcement}', [PeopleController::class, 'updateAnnouncement']);
            Route::delete('/announcements/{announcement}', [PeopleController::class, 'destroyAnnouncement']);
            Route::get('/leave', [LeaveController::class, 'all']);
            Route::post('/leave/{leave}/decision', [LeaveController::class, 'decision']);
            Route::get('/leave/{leave}/note', [LeaveController::class, 'downloadNote']);
            Route::get('/holidays', [HolidayController::class, 'index']);
            Route::post('/holidays', [HolidayController::class, 'store']);
            Route::match(['put', 'patch'], '/holidays/{holiday}', [HolidayController::class, 'update']);
            Route::delete('/holidays/{holiday}', [HolidayController::class, 'destroy']);
            Route::get('/events', [CompanyEventController::class, 'index']);
            Route::post('/events', [CompanyEventController::class, 'store']);
            Route::match(['put', 'patch'], '/events/{event}', [CompanyEventController::class, 'update']);
            Route::delete('/events/{event}', [CompanyEventController::class, 'destroy']);
            Route::get('/probation', [MonthlyReportController::class, 'probation']);
            // Recruitment — job openings + applicants.
            Route::get('/job-openings', [JobAdminController::class, 'openings']);
            Route::post('/job-openings', [JobAdminController::class, 'storeOpening']);
            Route::match(['put', 'patch'], '/job-openings/{opening}', [JobAdminController::class, 'updateOpening']);
            Route::delete('/job-openings/{opening}', [JobAdminController::class, 'destroyOpening']);
            Route::get('/applications', [JobAdminController::class, 'applications']);
            Route::patch('/applications/{application}', [JobAdminController::class, 'updateApplication']);
            Route::get('/applications/{application}/cv', [JobAdminController::class, 'downloadCv']);
        });
        // Executive report — CEO business summary (leadership/finance/admin).
        // Website visitors (PostHog) — same audience as the Ads report.
        Route::middleware('perm:google_ads')->prefix('web-analytics')->group(function () {
            Route::get('/summary', [WebAnalyticsController::class, 'summary'])->middleware('throttle:60,1');
            Route::get('/live', [WebAnalyticsController::class, 'live'])->middleware('throttle:120,1');
            Route::get('/clicks', [WebAnalyticsController::class, 'clicks'])->middleware('throttle:60,1');
            Route::get('/insights', [WebAnalyticsController::class, 'insights'])->middleware('throttle:60,1');
        });
        // Google Ads reporting — spend, campaigns, search terms, Ads leads.
        Route::middleware('perm:google_ads')->prefix('google-ads')->group(function () {
            Route::get('/status', [GoogleAdsController::class, 'status']);
            Route::get('/summary', [GoogleAdsController::class, 'summary']);
            Route::post('/sync', [GoogleAdsController::class, 'sync'])->middleware('throttle:6,1');
        });

        Route::middleware('perm:executive')->group(function () {
            Route::get('/executive/summary', [ExecutiveController::class, 'summary']);
        });
        // Suppliers — onboarding review & approval (operations/finance/leadership).
        Route::middleware('perm:suppliers')->group(function () {
            Route::get('/suppliers', [SupplierAdminController::class, 'index']);
            Route::get('/suppliers/{supplier}', [SupplierAdminController::class, 'show']);
            Route::patch('/suppliers/{supplier}/status', [SupplierAdminController::class, 'updateStatus']);
            Route::post('/suppliers/{supplier}/assign', [SupplierAdminController::class, 'assignApprover']);
            Route::get('/supplier-documents/{document}/download', [SupplierAdminController::class, 'downloadDocument']);
        });
        // Accounting — money ledger (junior records, senior approves).
        Route::middleware('perm:accounting')->prefix('accounting')->group(function () {
            Route::get('/accounts', [AccountingController::class, 'accounts']);
            Route::get('/categories', [AccountingController::class, 'categories']);
            Route::get('/transactions', [AccountingController::class, 'transactions']);
            Route::post('/transactions', [AccountingController::class, 'storeTransaction']);
            Route::get('/transactions/{transaction}/receipt', [AccountingController::class, 'downloadReceipt']);
            Route::get('/bills', [SupplierBillController::class, 'index']);
            Route::post('/bills', [SupplierBillController::class, 'store']);
            Route::post('/bills/{bill}/pay', [SupplierBillController::class, 'pay']);
            Route::get('/budgets', [BudgetController::class, 'index']);
            Route::get('/reports', [AccountingController::class, 'reports']);
            Route::get('/vat-report', [AccountingController::class, 'vatReport']);
            Route::get('/transactions/export', [AccountingController::class, 'exportTransactions']);
            Route::post('/extract-receipt', [AccountingController::class, 'extractReceipt']);
            // Receipt inbox: phone scans and uploads, kept encrypted until booked.
            Route::get('/receipts', [FinanceReceiptController::class, 'index']);
            Route::post('/receipts', [FinanceReceiptController::class, 'upload']);
            Route::post('/receipts/scan-link', [FinanceReceiptController::class, 'scanLink'])->middleware('throttle:20,1');
            Route::get('/receipts/{receipt}/file', [FinanceReceiptController::class, 'file']);
            Route::patch('/receipts/{receipt}', [FinanceReceiptController::class, 'update']);
            Route::post('/receipts/{receipt}/read', [FinanceReceiptController::class, 'read'])->middleware('throttle:20,1');
            Route::post('/receipts/{receipt}/record', [FinanceReceiptController::class, 'record']);
            Route::get('/recurring', [AccountingController::class, 'recurring']);
            // Invoices (accounts receivable).
            Route::get('/invoices', [InvoiceController::class, 'index']);
            Route::get('/invoices/{invoice}', [InvoiceController::class, 'show']);
            Route::post('/invoices', [InvoiceController::class, 'store']);
            Route::match(['put', 'patch'], '/invoices/{invoice}', [InvoiceController::class, 'update']);
            Route::post('/invoices/{invoice}/send', [InvoiceController::class, 'send']);
            Route::post('/invoices/{invoice}/payment', [InvoiceController::class, 'recordPayment']);
            Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'pdf']);
            // Petty cash vouchers: filled in here, numbered, printed and signed.
            Route::get('/petty-cash', [\App\Http\Controllers\Api\PettyCashController::class, 'index']);
            Route::post('/petty-cash', [\App\Http\Controllers\Api\PettyCashController::class, 'store']);
            Route::match(['put', 'patch'], '/petty-cash/{voucher}', [\App\Http\Controllers\Api\PettyCashController::class, 'update']);
            Route::post('/petty-cash/{voucher}/void', [\App\Http\Controllers\Api\PettyCashController::class, 'void']);
            Route::get('/petty-cash/{voucher}/pdf', [\App\Http\Controllers\Api\PettyCashController::class, 'pdf']);
            // General receipts: money received from anyone, typed in, numbered VHL-0001…, printed to sign and stamp.
            Route::get('/general-receipts', [\App\Http\Controllers\Api\GeneralReceiptController::class, 'index']);
            Route::post('/general-receipts', [\App\Http\Controllers\Api\GeneralReceiptController::class, 'store']);
            Route::match(['put', 'patch'], '/general-receipts/{receipt}', [\App\Http\Controllers\Api\GeneralReceiptController::class, 'update']);
            Route::post('/general-receipts/{receipt}/void', [\App\Http\Controllers\Api\GeneralReceiptController::class, 'void']);
            Route::get('/general-receipts/{receipt}/pdf', [\App\Http\Controllers\Api\GeneralReceiptController::class, 'pdf']);
            // Receipts issued for one invoice's payments.
            Route::get('/invoices/{invoice}/receipts', [PaymentReceiptController::class, 'forInvoice']);
            // FET stock overview — devices in/out per model, rolled up by week.
            Route::get('/stock', [FetStockController::class, 'index']);
            Route::get('/stock/export', [FetStockController::class, 'export']);
            Route::get('/stock/week-pdf', [FetStockController::class, 'weekPdf']);
            Route::get('/stock/holders-pdf', [FetStockController::class, 'holdersPdf']);
            Route::post('/stock', [FetStockController::class, 'store']);
            Route::patch('/stock/{movement}', [FetStockController::class, 'update']);
        });
        // Internal sales documents (contract templates) — the sales and marketing
        // team, quotation holders and Finance. Never served publicly.
        Route::middleware('perm:prospects,quotations,accounting')->group(function () {
            Route::get('/sales-documents', [SalesDocumentController::class, 'index']);
            Route::get('/sales-documents/{key}/{format}', [SalesDocumentController::class, 'file'])
                ->where(['key' => '[a-z0-9-]+', 'format' => 'pdf|docx']);

            // Sales contracts, filled in here and signed by the client online.
            Route::get('/contracts', [ContractController::class, 'index']);
            Route::get('/contracts/defaults', [ContractController::class, 'defaults']);
            Route::post('/contracts/preview', [ContractController::class, 'preview'])->middleware('throttle:60,1');
            Route::post('/contracts', [ContractController::class, 'store']);
            Route::get('/contracts/{contract}', [ContractController::class, 'show']);
            Route::match(['put', 'patch'], '/contracts/{contract}', [ContractController::class, 'update']);
            Route::get('/contracts/{contract}/pdf', [ContractController::class, 'pdf']);
            Route::post('/contracts/{contract}/send', [ContractController::class, 'send']);
            Route::post('/contracts/{contract}/void', [ContractController::class, 'void']);
        });
        // Quotations on the branded Coffee / FET templates — Finance, Marketing and
        // Operations staff named by Finance hold the `quotations` module. Turning a
        // quotation into an invoice touches the books, so it also needs `accounting`.
        Route::middleware('perm:quotations')->prefix('accounting')->group(function () {
            Route::get('/quotations', [QuotationController::class, 'index']);
            Route::post('/quotations', [QuotationController::class, 'store']);
            Route::get('/quotations/{quotation}', [QuotationController::class, 'show']);
            Route::match(['put', 'patch'], '/quotations/{quotation}', [QuotationController::class, 'update']);
            Route::get('/quotations/{quotation}/pdf', [QuotationController::class, 'pdf']);
            Route::post('/quotations/{quotation}/send', [QuotationController::class, 'send']);
            Route::post('/quotations/{quotation}/status', [QuotationController::class, 'status']);
            Route::post('/quotations/{quotation}/convert', [QuotationController::class, 'convert'])->middleware('perm:accounting');
            // Money received on an order (deposit before the invoice): Finance
            // records it and the receipt is issued at once.
            Route::post('/quotations/{quotation}/payment', [QuotationController::class, 'recordPayment'])->middleware('perm:accounting');
            Route::get('/quotations/{quotation}/receipts', [PaymentReceiptController::class, 'forOrder']);
        });
        // Payment receipts (orders and invoices): Sales and Finance both list,
        // download and email them to the customer.
        Route::middleware('perm:quotations,accounting')->prefix('accounting')->group(function () {
            Route::get('/payment-receipts', [PaymentReceiptController::class, 'index']);
            Route::get('/payment-receipts/export', [PaymentReceiptController::class, 'export']);
            Route::get('/payment-receipts/{receipt}/pdf', [PaymentReceiptController::class, 'pdf']);
            Route::post('/payment-receipts/{receipt}/send', [PaymentReceiptController::class, 'send'])->middleware('throttle:30,1');
        });
        // The editor's live preview serves both quotations and invoices.
        Route::post('/accounting/documents/preview', DocumentPreviewController::class)
            ->middleware(['perm:quotations,accounting', 'throttle:60,1']);
        // Who a quotation / invoice can be emailed to (team + clients on record).
        Route::get('/accounting/documents/recipients', DocumentRecipientController::class)
            ->middleware(['perm:quotations,accounting', 'throttle:120,1']);
        // Senior-finance-only actions (approval, account/category/budget management).
        Route::middleware('perm:accounting_approve')->prefix('accounting')->group(function () {
            Route::post('/accounts', [AccountingController::class, 'storeAccount']);
            Route::patch('/accounts/{account}', [AccountingController::class, 'updateAccount']);
            Route::post('/categories', [AccountingController::class, 'storeCategory']);
            Route::patch('/categories/{category}', [AccountingController::class, 'updateCategory']);
            Route::post('/transactions/{transaction}/approve', [AccountingController::class, 'approveTransaction']);
            Route::post('/transactions/{transaction}/void', [AccountingController::class, 'voidTransaction']);
            Route::post('/bills/{bill}/void', [SupplierBillController::class, 'void']);
            Route::post('/invoices/{invoice}/void', [InvoiceController::class, 'void']);
            Route::put('/budgets', [BudgetController::class, 'upsert']);
            Route::delete('/budgets/{budget}', [BudgetController::class, 'destroy']);
            Route::post('/recurring', [AccountingController::class, 'storeRecurring']);
            Route::patch('/recurring/{recurring}', [AccountingController::class, 'updateRecurring']);
            Route::delete('/recurring/{recurring}', [AccountingController::class, 'destroyRecurring']);
            Route::delete('/stock/{movement}', [FetStockController::class, 'destroy']);
        });

        // System settings + staff management — admin role only (not ops), per the BRD.
        Route::middleware('role:admin')->group(function () {
            Route::get('/settings', [SettingsController::class, 'index']);
            Route::put('/settings', [SettingsController::class, 'update']);
            // Microsoft Teams: status, events, explicit test message.
            Route::get('/teams', [TeamsAdminController::class, 'status']);
            Route::put('/teams/events', [TeamsAdminController::class, 'events']);
            Route::post('/teams/test', [TeamsAdminController::class, 'test'])->middleware('throttle:5,1');
            // Online-payments (Flutterwave) health: is the gateway live?
            Route::get('/payments/health', [PaymentHealthController::class, 'show']);
            Route::post('/payments/health/test', [PaymentHealthController::class, 'test']);
            // Google Ads connection: hands the ad account to the system, so admin only.
            Route::get('/google-ads/connect', [GoogleAdsController::class, 'connect']);
            Route::get('/google-ads/accounts', [GoogleAdsController::class, 'accounts']);
            Route::get('/google-ads/conversion-actions', [GoogleAdsController::class, 'conversionActions']);
            Route::put('/google-ads/account', [GoogleAdsController::class, 'updateAccount']);
            Route::delete('/google-ads', [GoogleAdsController::class, 'disconnect']);
            // Audit trail (read-only) — sensitive-action history.
            Route::get('/audit', [AuditController::class, 'index']);
            Route::get('/users', [UserAdminController::class, 'index']);
            Route::post('/users', [UserAdminController::class, 'store']);
            Route::patch('/users/{user}', [UserAdminController::class, 'update']);
            Route::post('/users/{user}/password', [UserAdminController::class, 'resetPassword']);
            Route::delete('/users/{user}', [UserAdminController::class, 'destroy']);
            // Private HR documents (employment contract, ID, certificates)
            Route::get('/users/{user}/documents', [UserAdminController::class, 'documents']);
            Route::post('/users/{user}/documents', [UserAdminController::class, 'uploadDocument']);
            Route::delete('/staff-documents/{document}', [UserAdminController::class, 'deleteDocument']);
        });
    });
});
