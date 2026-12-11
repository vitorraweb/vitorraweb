<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\Enquiry;
use App\Models\Order;
use App\Models\Prospect;
use App\Models\Task;
use App\Models\User;
use App\Notifications\EnquiryAssigned;
use App\Services\DocumentService;
use App\Support\LeadSource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    /** Dashboard summary — headline counts plus enquiry funnel & order/revenue breakdowns. */
    public function stats(): JsonResponse
    {
        $now       = now();
        $thisMonth = $now->copy()->startOfMonth();
        $lastMonth = $thisMonth->copy()->subMonthNoOverflow();

        /* ── Enquiries (the active funnel) ──────────────────────────────── */
        $enqStatusRaw = Enquiry::selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');
        $byStatus = [];
        foreach (['new', 'in_progress', 'quoted', 'converted', 'closed'] as $k) {
            $byStatus[$k] = (int) ($enqStatusRaw[$k] ?? 0);
        }

        $enqProductRaw = Enquiry::selectRaw(
            "CASE WHEN product_category IS NULL OR product_category = '' THEN 'GENERAL' ELSE product_category END AS p, COUNT(*) c"
        )->groupBy('p')->pluck('c', 'p');
        $byProduct = [];
        foreach (['FET', 'VARTA', 'SEAL', 'COFFEE', 'LOGISTICS', 'WEB', 'GENERAL'] as $k) {
            $byProduct[$k] = (int) ($enqProductRaw[$k] ?? 0);
        }

        $enqTotal       = Enquiry::count();
        $converted      = $byStatus['converted'];
        $conversionRate = $enqTotal > 0 ? round($converted / $enqTotal * 100, 1) : 0;

        // Average first-response time, from replied_at (set when an enquiry first leaves "new").
        $replied = Enquiry::whereNotNull('replied_at')->get(['created_at', 'replied_at']);
        $avgResponseHours = $replied->count() > 0
            ? round($replied->avg(fn ($e) => abs($e->created_at->diffInMinutes($e->replied_at))) / 60, 1)
            : null;

        /* ── Orders & revenue ───────────────────────────────────────────── */
        $ordStatusRaw = Order::selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');
        $ordByStatus = [];
        foreach (['pending', 'processing', 'shipped', 'delivered', 'complete', 'cancelled'] as $k) {
            $ordByStatus[$k] = (int) ($ordStatusRaw[$k] ?? 0);
        }

        // Amounts are stored in the order's own currency unit (UGX shillings / USD cents),
        // so we never sum across currencies — we report each separately.
        $byCurrency = fn ($collection) => [
            'UGX' => (int) ($collection['UGX'] ?? 0),
            'USD' => (int) ($collection['USD'] ?? 0),
        ];
        $pendingValue = Order::whereIn('status', ['pending', 'processing'])
            ->selectRaw('currency, SUM(total) s')->groupBy('currency')->pluck('s', 'currency');
        $revenue = Order::where('payment_status', 'paid')
            ->selectRaw('currency, SUM(total) s')->groupBy('currency')->pluck('s', 'currency');

        /* ── Prospects (outreach pipeline) ──────────────────────────────── */
        $prospectStatusRaw = Prospect::selectRaw('outreach_status, COUNT(*) c')->groupBy('outreach_status')->pluck('c', 'outreach_status');
        $prospectStatus = [];
        foreach (Prospect::STATUSES as $k) {
            $prospectStatus[$k] = (int) ($prospectStatusRaw[$k] ?? 0);
        }
        $prospectCatRaw = Prospect::selectRaw('category, COUNT(*) c')->groupBy('category')->pluck('c', 'category');
        $prospectCat = [];
        foreach (Prospect::CATEGORIES as $k) {
            $prospectCat[$k] = (int) ($prospectCatRaw[$k] ?? 0);
        }
        $prospectTotal = Prospect::count();
        $prospectReached = $prospectTotal - $prospectStatus['not_contacted'] - $prospectStatus['bounced'];

        /* ── Where leads come from ──────────────────────────────────────
           Grouped on the normalised label rather than the raw UTM fields, so
           tagged and auto-tagged Google traffic count as one channel. Rows
           predating lead-source tracking have a NULL label and are reported as
           "unknown" — not folded into "direct", which would overstate the
           share of people who found us on their own.

           `converted` is the number that matters commercially: a channel can
           deliver volume and still be worthless, which is exactly what the
           Google Ads spend turned out to be doing. */
        $sourceRows = Enquiry::selectRaw(
            "COALESCE(NULLIF(lead_source, ''), 'unknown') AS s,
             COUNT(*) c,
             SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) conv"
        )->groupBy('s')->orderByDesc('c')->get();

        $bySource = $sourceRows->map(fn ($r) => [
            'source'    => $r->s,
            'count'     => (int) $r->c,
            'converted' => (int) $r->conv,
        ])->values();

        /* ── Channel × product ──────────────────────────────────────────
           Answers "how many website enquiries came from our Meta ads?" in
           one look. Labels fold into channels (LeadSource::channel), then
           split by product; `last_30` shows whether a channel is live now. */
        $since30 = $now->copy()->subDays(30);
        $channelRows = Enquiry::selectRaw(
            "COALESCE(NULLIF(lead_source, ''), 'unknown') AS s,
             COALESCE(NULLIF(product_category, ''), 'GENERAL') AS p,
             COUNT(*) c,
             SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) conv,
             SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) recent",
            [$since30]
        )->groupBy('s', 'p')->get();

        $byChannel = [];
        foreach ($channelRows as $r) {
            $ch = LeadSource::channel($r->s);
            $byChannel[$ch] ??= ['channel' => $ch, 'label' => LeadSource::CHANNELS[$ch], 'count' => 0, 'converted' => 0, 'last_30' => 0, 'by_product' => []];
            $byChannel[$ch]['count'] += (int) $r->c;
            $byChannel[$ch]['converted'] += (int) $r->conv;
            $byChannel[$ch]['last_30'] += (int) $r->recent;
            $byChannel[$ch]['by_product'][$r->p] = ($byChannel[$ch]['by_product'][$r->p] ?? 0) + (int) $r->c;
        }
        $byChannel = collect($byChannel)->sortByDesc('count')->values();

        $campaignRows = Enquiry::whereNotNull('utm_campaign')
            ->selectRaw('utm_campaign, COUNT(*) c')
            ->groupBy('utm_campaign')->orderByDesc('c')->take(10)->get();

        /* ── 30-day trend (the overview's day-by-day graph) ──────────────── */
        $sevenDaysAgo = $now->copy()->subDays(29)->startOfDay();
        $enqTrendRaw = Enquiry::where('created_at', '>=', $sevenDaysAgo)
            ->selectRaw('DATE(created_at) d, COUNT(*) c')->groupBy('d')->pluck('c', 'd');
        $ordTrendRaw = Order::where('created_at', '>=', $sevenDaysAgo)
            ->selectRaw('DATE(created_at) d, COUNT(*) c')->groupBy('d')->pluck('c', 'd');

        $trendLabels = [];
        $enqTrend = [];
        $ordTrend = [];
        for ($i = 29; $i >= 0; $i--) {
            $day = $now->copy()->subDays($i);
            $key = $day->format('Y-m-d');
            $trendLabels[] = $day->format('j M');
            $enqTrend[] = (int) ($enqTrendRaw[$key] ?? 0);
            $ordTrend[] = (int) ($ordTrendRaw[$key] ?? 0);
        }

        /* ── Recent activity feed (latest enquiries, orders, messages) ──── */
        $recentEnquiries = Enquiry::latest()->take(8)->get(['id', 'name', 'product_category', 'status', 'created_at'])
            ->map(fn ($e) => [
                'type'       => 'enquiry',
                'title'      => "{$e->name} — " . ($e->product_category ?: 'General') . ' enquiry',
                'meta'       => ucfirst(str_replace('_', ' ', $e->status)),
                'created_at' => $e->created_at,
                'href'       => '/admin/enquiries',
            ]);

        $recentOrders = Order::latest()->take(8)->get(['id', 'reference', 'customer_name', 'total', 'currency', 'status', 'created_at'])
            ->map(fn ($o) => [
                'type'       => 'order',
                'title'      => "Order {$o->reference} — " . ($o->customer_name ?: 'Guest'),
                'meta'       => $o->currency === 'USD' ? '$' . number_format($o->total / 100, 2) : 'UGX ' . number_format($o->total),
                'created_at' => $o->created_at,
                'href'       => '/admin/orders',
            ]);

        $recentMessages = ContactMessage::latest()->take(8)->get(['id', 'name', 'subject', 'created_at'])
            ->map(fn ($m) => [
                'type'       => 'message',
                'title'      => "{$m->name} — " . ($m->subject ?: 'Contact message'),
                'meta'       => 'Message',
                'created_at' => $m->created_at,
                'href'       => '/admin/messages',
            ]);

        $recentActivity = $recentEnquiries->concat($recentOrders)->concat($recentMessages)
            ->sortByDesc('created_at')->take(10)->values()
            ->map(fn ($a) => [...$a, 'created_at' => $a['created_at']->toIso8601String()]);

        return response()->json([
            'data' => [
                // Legacy headline keys (kept for compatibility).
                'enquiries_new'   => $byStatus['new'],
                'enquiries_total' => $enqTotal,
                'messages_unread' => ContactMessage::where('status', 'unread')->count(),
                'orders_pending'  => $ordByStatus['pending'],
                'orders_total'    => Order::count(),

                'enquiries' => [
                    'total'              => $enqTotal,
                    'open'               => $byStatus['new'] + $byStatus['in_progress'],
                    'converted'          => $converted,
                    'conversion_rate'    => $conversionRate,
                    'this_month'         => Enquiry::where('created_at', '>=', $thisMonth)->count(),
                    'last_month'         => Enquiry::whereBetween('created_at', [$lastMonth, $thisMonth])->count(),
                    'by_product'         => $byProduct,
                    'by_status'          => $byStatus,
                    'avg_response_hours' => $avgResponseHours,
                ],
                'orders' => [
                    'total'         => Order::count(),
                    'pending'       => $ordByStatus['pending'] + $ordByStatus['processing'],
                    'by_status'     => $ordByStatus,
                    'this_month'    => Order::where('created_at', '>=', $thisMonth)->count(),
                    'last_month'    => Order::whereBetween('created_at', [$lastMonth, $thisMonth])->count(),
                    'pending_value' => $byCurrency($pendingValue),
                    'revenue'       => $byCurrency($revenue),
                ],
                'prospects' => [
                    'total'         => $prospectTotal,
                    'reached'       => $prospectReached,
                    'converted'     => $prospectStatus['converted'],
                    'needs_fixing'  => Prospect::whereNotNull('flags')->count(),
                    'follow_ups_due' => Prospect::whereNotNull('follow_up_on')->whereDate('follow_up_on', '<=', today())->count(),
                    'by_status'     => $prospectStatus,
                    'by_category'   => $prospectCat,
                ],
                'lead_sources' => [
                    'by_source'    => $bySource,
                    'by_channel'   => $byChannel,
                    'by_campaign'  => $campaignRows->map(fn ($r) => [
                        'campaign' => $r->utm_campaign,
                        'count'    => (int) $r->c,
                    ])->values(),
                    'tracked_from' => Enquiry::whereNotNull('lead_source')->min('created_at'),
                ],
                'trends' => [
                    'labels'    => $trendLabels,
                    'enquiries' => $enqTrend,
                    'orders'    => $ordTrend,
                ],
                'recent_activity' => $recentActivity,
            ],
        ]);
    }


    /**
     * "Needs attention" feed for the dashboard — contacts going cold in the
     * pipeline, overdue tasks, and enquiries nobody has actioned yet.
     * Scoped the same way as TaskController::stats(): admins see everything,
     * everyone else sees their own + their department's.
     */
    public function alerts(Request $request): JsonResponse
    {
        $user = $request->user();

        $staleContacts = app(CustomerController::class)->staleContacts($user->isAdmin() ? null : $user->id);

        $taskQuery = Task::with('assignee:id,name')
            ->whereNotNull('due_date')
            ->where('due_date', '<', now()->startOfDay())
            ->where('status', '!=', 'done');

        if (! $user->isAdmin()) {
            $taskQuery->where(function ($q) use ($user) {
                $q->where('assigned_to', $user->id)
                    ->orWhere('created_by', $user->id);
                if ($user->department) {
                    $q->orWhere('department', $user->department);
                }
            });
        }

        $overdueTasks = $taskQuery->orderBy('due_date')->get();

        $unactionedQuery = Enquiry::where('status', 'new')
            ->where('created_at', '<', now()->subHours(24))
            ->latest();

        return response()->json(['data' => [
            'stale_contacts' => $staleContacts,
            'overdue_tasks' => [
                'count' => $overdueTasks->count(),
                'items' => $overdueTasks->take(10)->map(fn ($t) => [
                    'id'       => $t->id,
                    'title'    => $t->title,
                    'due_date' => $t->due_date,
                    'assignee' => $t->assignee,
                ])->values(),
            ],
            'unactioned_enquiries' => [
                'count' => $unactionedQuery->count(),
                'items' => $unactionedQuery->take(10)->get(['id', 'name', 'product_category', 'created_at']),
            ],
        ]]);
    }

    /** Paginated enquiries list (newest first) */
    public function enquiries(Request $request): JsonResponse
    {
        $query = Enquiry::latest();

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('category')) {
            $query->where('product_category', strtoupper($request->category));
        }
        if ($request->filled('q')) {
            $q = '%'.addcslashes((string) $request->string('q'), '%_\\').'%';
            $query->where(fn ($w) => $w->where('name', 'like', $q)
                ->orWhere('email', 'like', $q)
                ->orWhere('company', 'like', $q));
        }
        $this->filterByChannel($query, $request);

        return response()->json($query->paginate(25)->through(
            fn (Enquiry $e) => $e->setAttribute('lead_channel', LeadSource::channel($e->lead_source))
        ));
    }

    /**
     * Narrow an enquiry query to where the lead came from: a channel
     * (`?channel=meta_ads`, see LeadSource::CHANNELS) or one exact label
     * (`?source=facebook / paid`).
     */
    private function filterByChannel($query, Request $request): void
    {
        if ($request->filled('channel') && array_key_exists((string) $request->channel, LeadSource::CHANNELS)) {
            $channel = (string) $request->channel;
            $labels = LeadSource::labelsFor($channel, Enquiry::query()->distinct()->pluck('lead_source'));
            $query->where(function ($w) use ($channel, $labels) {
                $w->whereIn('lead_source', $labels ?: ['']);
                if ($channel === 'unknown') {
                    $w->orWhereNull('lead_source')->orWhere('lead_source', '')->orWhere('lead_source', 'unknown');
                }
            });
        }
        if ($request->filled('source')) {
            $query->where('lead_source', (string) $request->source);
        }
    }

    /** Update an enquiry's status */
    public function updateEnquiry(Request $request, Enquiry $enquiry): JsonResponse
    {
        // PATCH semantics — each field is updatable on its own (status OR assignee).
        $data = $request->validate([
            'status'           => ['sometimes', 'required', 'in:new,in_progress,quoted,converted,closed'],
            'assigned_to'      => ['sometimes', 'nullable', 'string', 'max:255'],
            'assigned_user_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
        ]);

        // Record first-response time the first time an enquiry moves off "new".
        if (isset($data['status']) && $data['status'] !== 'new' && $enquiry->replied_at === null) {
            $data['replied_at'] = now();
        }

        $previousAssignee = $enquiry->assigned_user_id;
        $enquiry->update($data);

        // Notify only when newly assigned (or reassigned) to a specific person —
        // not on every unrelated field update, and not when unassigning.
        if (
            array_key_exists('assigned_user_id', $data)
            && $data['assigned_user_id']
            && $data['assigned_user_id'] !== $previousAssignee
        ) {
            User::find($data['assigned_user_id'])?->notify(new EnquiryAssigned($enquiry));
        }

        return response()->json(['data' => $enquiry]);
    }

    /** Staff who can be assigned an enquiry — for the reassignment dropdown. */
    public function assignableUsers(): JsonResponse
    {
        return response()->json(['data' => User::whereIn('role', ['admin', 'ops'])
            ->orderBy('name')
            ->get(['id', 'name'])]);
    }

    /**
     * Convert a quoted enquiry into a cash-reserved order.
     *
     * Staff pick the agreed price and (for FET) the device tier explicitly —
     * `Enquiry.requirements` stores translated display labels, not raw tier
     * ids, so we don't try to parse them. Setting `product_slug = 'fet-{tier}'`
     * on the line item is what lets the customer portal's savings widget
     * recognise this order later.
     */
    public function convertEnquiryToOrder(Request $request, Enquiry $enquiry): JsonResponse
    {
        if ($enquiry->status !== 'quoted') {
            throw ValidationException::withMessages([
                'status' => 'Only quoted enquiries can be converted to an order.',
            ]);
        }

        if (Order::where('enquiry_id', $enquiry->id)->exists()) {
            throw ValidationException::withMessages([
                'enquiry' => 'This enquiry has already been converted to an order.',
            ]);
        }

        $data = $request->validate([
            'currency'     => ['required', 'in:UGX,USD'],
            'agreed_total' => ['required', 'integer', 'min:1'],
            'tier'         => ['nullable', 'in:car,suv,lighttruck,heavytruck'],
            'quantity'     => ['nullable', 'integer', 'min:1', 'max:50'],
            'product_name' => ['nullable', 'string', 'max:255'],
            'notes'        => ['nullable', 'string', 'max:2000'],
        ]);

        $qty = (int) ($data['quantity'] ?? 1);

        $productName = $data['product_name']
            ?? trim(($enquiry->product_category ?: 'Custom') . ' order — converted from enquiry #' . $enquiry->id);

        $productSlug = $data['tier']
            ? "fet-{$data['tier']}"
            : strtolower(($enquiry->product_category ?: 'general')) . '-custom';

        $order = DB::transaction(function () use ($enquiry, $data, $qty, $productName, $productSlug) {
            $order = Order::create([
                'reference'        => OrderController::makeReference(),
                'enquiry_id'       => $enquiry->id,
                'customer_name'    => $enquiry->name,
                'customer_email'   => $enquiry->email,
                'customer_phone'   => $enquiry->phone,
                'currency'         => $data['currency'],
                'subtotal'         => $data['agreed_total'],
                'total'            => $data['agreed_total'],
                'status'           => 'pending',
                'payment_method'   => 'cash',
                'payment_status'   => 'pending',
                'shipping_address' => [],
                'notes'            => $data['notes'] ?? null,
            ]);

            $order->items()->create([
                'product_name'         => $productName,
                'product_slug'         => $productSlug,
                'options'              => [],
                'quantity'             => $qty,
                'unit_price_ugx'       => $data['currency'] === 'UGX' ? intdiv($data['agreed_total'], $qty) : 0,
                'unit_price_usd_cents' => $data['currency'] === 'USD' ? intdiv($data['agreed_total'], $qty) : 0,
                'line_total'           => $data['agreed_total'],
            ]);

            $enquiry->update(['status' => 'converted']);

            return $order;
        });

        $order->load('items');

        try {
            app(DocumentService::class)->generateReservationConfirmation($order);
        } catch (\Throwable $e) {
            Log::warning('Failed to generate reservation confirmation PDF', [
                'order_id' => $order->id,
                'error'    => $e->getMessage(),
            ]);
        }

        return response()->json([
            'data'    => $order,
            'message' => 'Enquiry converted to order.',
        ], 201);
    }

    /** Paginated contact messages */
    public function messages(Request $request): JsonResponse
    {
        $query = ContactMessage::latest();

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->paginate(min(200, max(1, (int) $request->query('per_page', 25)))));
    }

    /** Mark a contact message as read */
    public function markRead(ContactMessage $message): JsonResponse
    {
        $message->update(['status' => 'read', 'read_at' => now()]);

        return response()->json(['data' => $message]);
    }

    /** Paginated orders */
    public function orders(Request $request): JsonResponse
    {
        $query = Order::with(['items', 'user:id,name,email', 'documents', 'enquiry:id,lead_source,utm_campaign,message'])->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('payment')) {
            $query->where('payment_status', $request->payment);
        }
        // Find an order by its number or the customer's name, email or phone.
        if ($t = trim((string) $request->query('q'))) {
            $query->where(fn ($w) => $w->where('reference', 'like', "%{$t}%")->orWhere('customer_name', 'like', "%{$t}%")
                ->orWhere('customer_email', 'like', "%{$t}%")->orWhere('customer_phone', 'like', "%{$t}%"));
        }

        $page = $query->paginate(min(100, max(1, (int) $request->query('per_page', 25))));

        // Where each order came from, so Operations sees which ads and channels
        // actually produce paying customers. Website orders carry their lead.
        $page->getCollection()->transform(function (Order $o) {
            $lead = $o->enquiry;
            $channel = $lead ? \App\Support\LeadSource::channel($lead->lead_source) : null;
            $o->setAttribute('channel', $channel ? (\App\Support\LeadSource::CHANNELS[$channel] ?? $channel) : null);
            $o->setAttribute('campaign', $lead?->utm_campaign);
            $o->setAttribute('website_order', $lead !== null && str_starts_with((string) $lead->message, 'Website order'));
            $o->unsetRelation('enquiry');

            return $o;
        });

        return response()->json($page);
    }

    /**
     * Update an order's status, payment status, tracking, and installation
     * details. Each field is updatable independently (PATCH semantics) so
     * staff can mark payment received without also touching shipping status,
     * and vice versa.
     *
     * Crossing into `delivered` for the first time stamps `delivered_at` and
     * generates the installation certificate; payment_status flipping to
     * `paid` generates the payment receipt. Both PDFs are generated
     * synchronously and failures are logged, never blocking the response.
     */
    public function updateOrder(Request $request, Order $order): JsonResponse
    {
        $data = $request->validate([
            'status'                       => ['sometimes', 'required', 'in:pending,processing,shipped,delivered,complete,cancelled'],
            'payment_status'               => ['sometimes', 'required', 'in:pending,partial,paid'],
            'preferred_installation_date'  => ['sometimes', 'nullable', 'date'],
            'installation_location'        => ['sometimes', 'nullable', 'string', 'max:255'],
            'tracking_number'              => ['sometimes', 'nullable', 'string', 'max:255'],
            'notes'                        => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        $wasPaid      = $order->payment_status === 'paid';
        $wasDelivered = $order->delivered_at !== null;

        if (($data['status'] ?? null) === 'delivered' && ! $wasDelivered) {
            $data['delivered_at'] = now();
        }

        $order->update($data);

        $docs = app(DocumentService::class);

        if (($data['payment_status'] ?? null) === 'paid' && ! $wasPaid) {
            try {
                $docs->generatePaymentReceipt($order);
            } catch (\Throwable $e) {
                Log::warning('Failed to generate payment receipt PDF', [
                    'order_id' => $order->id,
                    'error'    => $e->getMessage(),
                ]);
            }
        }

        if (isset($data['delivered_at']) && $order->enquiry_id) {
            // Website orders: ask for a review once, now that it is fitted/collected.
            try {
                \Illuminate\Support\Facades\Mail::to($order->customer_email)->send(new \App\Mail\ReviewRequest($order));
            } catch (\Throwable $e) {
                Log::warning('Review request email failed', ['order_id' => $order->id, 'error' => $e->getMessage()]);
            }
        }

        if (isset($data['delivered_at'])) {
            try {
                $docs->generateInstallationCertificate($order);
            } catch (\Throwable $e) {
                Log::warning('Failed to generate installation certificate PDF', [
                    'order_id' => $order->id,
                    'error'    => $e->getMessage(),
                ]);
            }
        }

        return response()->json(['data' => $order->load(['items', 'documents'])]);
    }

    /** Stream all enquiries as a CSV download. */
    public function exportEnquiries(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $query = Enquiry::latest();
        if ($request->filled('status'))   $query->where('status', $request->status);
        if ($request->filled('category')) $query->where('product_category', strtoupper($request->category));
        $this->filterByChannel($query, $request);
        $enquiries = $query->get();

        return response()->stream(function () use ($enquiries) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Date', 'Name', 'Email', 'Company', 'Phone', 'Country', 'Product', 'Status', 'Assigned To', 'Message', 'Channel', 'Source', 'Campaign']);
            foreach ($enquiries as $e) {
                fputcsv($out, [
                    $e->id,
                    $e->created_at->format('Y-m-d'),
                    $e->name,
                    $e->email,
                    $e->company ?? '',
                    $e->phone ?? '',
                    $e->country ?? '',
                    $e->product_category ?? '',
                    $e->status,
                    $e->assigned_to ?? '',
                    $e->message,
                    LeadSource::CHANNELS[LeadSource::channel($e->lead_source)],
                    $e->lead_source ?? '',
                    $e->utm_campaign ?? '',
                ]);
            }
            fclose($out);
        }, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="enquiries-' . now()->format('Y-m-d') . '.csv"',
            'Cache-Control'       => 'no-cache, no-store',
        ]);
    }
}
