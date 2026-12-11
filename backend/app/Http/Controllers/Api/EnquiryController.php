<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\NewEnquiry;
use App\Models\Enquiry;
use App\Rules\PhoneNumber;
use App\Support\LeadSource;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

class EnquiryController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product_category'     => ['nullable', Rule::in(['FET', 'VARTA', 'SEAL', 'COFFEE', 'LOGISTICS', 'WEB', ''])],
            'name'                 => ['required', 'string', 'max:255'],
            'email'                => ['required', 'email', 'max:255'],
            'company'              => ['nullable', 'string', 'max:255'],
            'phone'                => ['nullable', 'string', 'max:50', new PhoneNumber()],
            'country'              => ['required', 'string', 'max:100'],
            // Either a free-text message or structured requirements must be present.
            'message'              => ['nullable', 'string', 'max:5000', 'required_without:requirements'],
            // Structured, quote-ready answers from the product-aware form.
            'requirements'         => ['nullable', 'array', 'max:40'],
            'requirements.*.key'   => ['required_with:requirements', 'string', 'max:100'],
            'requirements.*.label' => ['required_with:requirements', 'string', 'max:200'],
            'requirements.*.value' => ['required_with:requirements', 'string', 'max:2000'],
            // Where this lead came from, captured by the browser on the landing
            // page. Untrusted and entirely optional — a blocked or stripped
            // referrer must never cost us the enquiry itself.
            'attribution'          => ['nullable', 'array'],
        ]);

        $data['phone'] = Phone::e164($data['phone'] ?? null);

        // A repeat of the same enquiry a moment ago (double tap, retry on a
        // slow connection) returns the first one: one lead, one team email.
        if ($dup = Enquiry::recentDuplicate($data['email'], $data['product_category'] ?? null, $data['message'] ?? null, $data['requirements'] ?? null)) {
            return response()->json([
                'data'      => $dup,
                'duplicate' => true,
                'message'   => 'Enquiry received. We will be in touch within 24 hours.',
            ], 200);
        }

        // Resolve the channel before create() so it is stored on the row itself
        // and not inferred later from something that has since been lost.
        $data = array_merge($data, LeadSource::resolve($request->input('attribution', []) ?: []));

        // Auto-route by product: assign the owning team and pick its inbox.
        $route = config('enquiries.routing')[$data['product_category'] ?? ''] ?? null;
        $data['assigned_to'] = $route['team'] ?? config('enquiries.default_team');

        $enquiry = Enquiry::create($data);

        // Notify the routed team inbox (falls back to the general team address);
        // reply-to (customer) is set in the mailable's envelope.
        $inbox = ($route['email'] ?? null) ?: config('mail.team_address');
        Mail::to($inbox)->send(new NewEnquiry($enquiry));
        // And to the team's Teams channel, when configured (never blocks this).
        app(\App\Services\Teams\TeamsAlerts::class)->newEnquiry($enquiry);
        // And in the console (bell, rail count, browser alert) for whoever handles enquiries.
        \App\Support\Alerts::toModule('enquiries', 'leads', 'New enquiry from '.$enquiry->name, ($enquiry->product_category ?: 'General').' · '.\Illuminate\Support\Str::limit((string) $enquiry->message, 90), '/admin/enquiries');

        return response()->json([
            'data'    => $enquiry,
            'message' => 'Enquiry received. We will be in touch within 24 hours.',
        ], 201);
    }
}
