<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ValidatesBrandedDocument;
use App\Http\Controllers\Controller;
use App\Mail\QuotationMail;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\Invoice;
use App\Models\PaymentReceipt;
use App\Models\Prospect;
use App\Models\Quotation;
use App\Mail\DocumentForReview;
use App\Services\Payments\PaymentReceipts;
use App\Support\Audit;
use App\Support\BrandedDocument;
use App\Support\DocumentRecipients;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Quotations on the Finance team's branded Coffee / FET templates.
 * draft → sent → accepted / declined (or void); an accepted quotation turns
 * into a commercial or final invoice in one step, copying every field.
 */
class QuotationController extends Controller
{
    use ValidatesBrandedDocument;

    public function index(Request $request): JsonResponse
    {
        $q = Quotation::with('invoices:id,quotation_id,number,kind,status')->withSum(['receipts as paid_sum' => fn ($r) => $r->where('status', 'issued')], 'amount')->latest('issue_date')->latest('id');
        if ($request->filled('status')) {
            $request->query('status') === 'expired'
                ? $q->where('status', 'sent')->whereDate('valid_until', '<', now())
                : $q->where('status', $request->query('status'));
        }
        if ($request->filled('business')) {
            $q->where('business', $request->query('business'));
        }
        if ($request->filled('q')) {
            $term = '%'.addcslashes((string) $request->query('q'), '%_\\').'%';
            $q->where(fn ($w) => $w->where('number', 'like', $term)->orWhere('customer_name', 'like', $term)->orWhere('customer_email', 'like', $term));
        }

        return response()->json([
            'data'     => $q->limit(500)->get()->map(fn (Quotation $x) => $this->shape($x)),
            'statuses' => Quotation::STATUSES,
        ]);
    }

    public function show(Quotation $quotation): JsonResponse
    {
        return response()->json(['data' => $this->shape($quotation->load('items', 'invoices'), full: true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $quotation = DB::transaction(function () use ($data, $request) {
            $quotation = Quotation::create($this->fields($data) + [
                'number'     => Quotation::nextNumber($data['business'] ?? null),
                'status'     => 'draft',
                'created_by' => $request->user()->id,
            ]);
            $this->syncItems($quotation, $data['items']);

            return $quotation;
        });

        return response()->json(['data' => $this->shape($quotation->fresh(['items', 'invoices']), full: true)], 201);
    }

    public function update(Request $request, Quotation $quotation): JsonResponse
    {
        if (! in_array($quotation->status, ['draft', 'sent', 'accepted'], true)) {
            return response()->json(['message' => 'A declined, expired or void quotation cannot be edited.'], 422);
        }
        $data = $this->validated($request);

        DB::transaction(function () use ($quotation, $data) {
            $quotation->update($this->fields($data));
            $quotation->items()->delete();
            $this->syncItems($quotation, $data['items']);
        });

        return response()->json(['data' => $this->shape($quotation->fresh(['items', 'invoices']), full: true)]);
    }

    public function pdf(Quotation $quotation): Response
    {
        return BrandedDocument::pdf($quotation->load('items'))->download($quotation->number.'.pdf');
    }

    /** Email the quotation PDF to the customer and mark it sent. */
    /**
     * Email the quotation to the people the sender chose: the client (marks it
     * sent and books a follow-up) and/or colleagues (a "for review" copy that
     * changes nothing). See DocumentRecipients for who is allowed.
     */
    public function send(Request $request, Quotation $quotation): JsonResponse
    {
        if ($quotation->status === 'void') {
            return response()->json(['message' => 'This quotation is void.'], 422);
        }

        ['team' => $team, 'clients' => $clients, 'note' => $note] = DocumentRecipients::fromRequest($request, $quotation->customer_email);

        $pdf = BrandedDocument::pdf($quotation->load('items'))->output();
        if ($clients) {
            Mail::to($clients)->send(new QuotationMail($quotation, $pdf));
        }
        if ($team->isNotEmpty()) {
            Mail::to($team)->send(new DocumentForReview($quotation, $pdf, $request->user(), $note, customerSent: (bool) $clients));
        }

        if ($clients) {
            if ($quotation->status === 'draft') {
                $quotation->update(['status' => 'sent', 'sent_at' => now()]);
            }
            $this->scheduleFollowUp($quotation, $clients);
        }

        Audit::log('quotation.send', "Emailed {$quotation->number}", $quotation, [
            'clients' => $clients, 'team' => $team->pluck('email')->all(),
        ]);

        return response()->json(['data' => $this->shape($quotation->fresh(['items', 'invoices']), full: true)]);
    }

    /**
     * A quotation that is sent and never chased is a lost sale. The customer
     * on the prospect list (matched by email) is marked "quoted" and given a
     * follow-up date, so they show under "Follow-ups due" when it arrives.
     * An existing customer keeps the "converted" status; an earlier
     * follow-up the team set by hand is never pushed back.
     */
    private function scheduleFollowUp(Quotation $quotation, array $emails): void
    {
        $product = match ($quotation->business) {
            'coffee' => 'COFFEE',
            'fet'    => 'FET',
            default  => null,
        };
        $due = today()->addDays((int) config('pipeline.quotation_follow_up_days', 3));

        Prospect::where(fn ($q) => collect($emails)->each(fn ($e) => $q->orWhereRaw('LOWER(email) = ?', [mb_strtolower(trim($e))])))
            ->when($product, fn ($q) => $q->where('product', $product))
            ->get()
            ->each(function (Prospect $p) use ($quotation, $due) {
                $p->update([
                    'outreach_status' => $p->outreach_status === 'converted' ? 'converted' : 'quoted',
                    'follow_up_on'    => $p->follow_up_on && $p->follow_up_on->lt($due) && $p->follow_up_on->gte(today())
                        ? $p->follow_up_on
                        : $due,
                    'follow_up'       => "Chase quotation {$quotation->number}",
                ]);
            });
    }

    /** Record the customer's answer, or withdraw the quotation. */
    public function status(Request $request, Quotation $quotation): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['sent', 'accepted', 'declined', 'void'])]]);
        if ($quotation->status === 'void') {
            return response()->json(['message' => 'This quotation is void.'], 422);
        }
        $quotation->update(['status' => $data['status']]);

        return response()->json(['data' => $this->shape($quotation->fresh(['items', 'invoices']), full: true)]);
    }

    /**
     * Turn the quotation into an invoice (commercial or final) — a new draft
     * carrying every field and line across. The quotation is marked accepted.
     */
    public function convert(Request $request, Quotation $quotation): JsonResponse
    {
        $data = $request->validate([
            'kind'     => ['required', Rule::in(Invoice::KINDS)],
            'due_date' => ['nullable', 'date'],
        ]);
        if (in_array($quotation->status, ['declined', 'void'], true)) {
            return response()->json(['message' => 'A declined or void quotation cannot be invoiced.'], 422);
        }

        $invoice = DB::transaction(function () use ($quotation, $data, $request) {
            $quotation->load('items');
            $invoice = Invoice::create($quotation->only(Quotation::BRANDED_FIELDS) + [
                'number'       => Invoice::nextNumberFor($quotation->business, $data['kind']),
                'kind'         => $data['kind'],
                'quotation_id' => $quotation->id,
                'sector'       => match ($quotation->business) { 'coffee' => 'COFFEE', 'fet' => 'FET', default => null },
                'issue_date'   => now()->toDateString(),
                'due_date'     => $data['due_date'] ?? now()->addDays(30)->toDateString(),
                'notes'        => $quotation->notes,
                'status'       => 'draft',
                'source'       => 'quotation',
                'source_id'    => $quotation->id,
                'created_by'   => $request->user()->id,
            ]);
            foreach ($quotation->items as $it) {
                [$subtotal, $vat, $total] = $invoice->splitTax($it->quantity * $it->unit_price);
                $invoice->items()->create([
                    'description'   => $it->name,
                    'details'       => $it->details,
                    'unit'          => $it->unit,
                    'quantity'      => $it->quantity,
                    'unit_price'    => $it->unit_price,
                    'vat_rate'      => $quotation->tax_rate,
                    'line_subtotal' => $subtotal,
                    'vat_amount'    => $vat,
                    'line_total'    => $total,
                ]);
            }
            $invoice->recalcTotals();
            // Deposits already received on the order count as paid on the invoice.
            app(PaymentReceipts::class)->carryToInvoice($quotation, $invoice);
            if (in_array($quotation->status, ['draft', 'sent'], true)) {
                $quotation->update(['status' => 'accepted']);
            }

            return $invoice;
        });

        return response()->json(['data' => ['id' => $invoice->id, 'number' => $invoice->number]], 201);
    }

    /**
     * Money received against the order (typically the deposit, before any
     * invoice). The receipt is issued straight away; the money goes to the
     * books as a draft income entry for senior approval, and voiding that
     * entry voids the receipt.
     */
    public function recordPayment(Request $request, Quotation $quotation, PaymentReceipts $receipts): JsonResponse
    {
        if (in_array($quotation->status, ['declined', 'void'], true)) {
            return response()->json(['message' => 'A declined or void quotation cannot take a payment.'], 422);
        }

        $data = $request->validate([
            'finance_account_id' => ['required', Rule::exists('finance_accounts', 'id')],
            'amount'             => ['required', 'integer', 'min:1'],
            'occurred_on'        => ['nullable', 'date', 'before_or_equal:today'],
            'payment_method'     => ['required', Rule::in(array_keys(PaymentReceipt::METHODS))],
            'payment_reference'  => ['nullable', 'string', 'max:120'],
        ]);

        $account = FinanceAccount::findOrFail($data['finance_account_id']);
        if ($account->currency !== $quotation->currency) {
            throw ValidationException::withMessages(['finance_account_id' => ["Receive this {$quotation->currency} order into a {$quotation->currency} account."]]);
        }
        $owing = $receipts->orderBalance($quotation);
        if ($data['amount'] > $owing) {
            throw ValidationException::withMessages(['amount' => ['That is more than the '.BrandedDocument::money($quotation->currency, $owing).' still owed on this order.']]);
        }

        $receipt = DB::transaction(function () use ($quotation, $data, $account, $request, $receipts) {
            $tx = FinanceTransaction::create([
                'type'                => 'income',
                'finance_account_id'  => $account->id,
                'finance_category_id' => FinanceCategory::where('kind', 'income')->where('is_active', true)->value('id'),
                'sector'              => match ($quotation->business) { 'coffee' => 'COFFEE', 'fet' => 'FET', default => null },
                'currency'            => $quotation->currency,
                'amount'              => $data['amount'],
                'occurred_on'         => $data['occurred_on'] ?? now()->toDateString(),
                'description'         => $quotation->headingLabel().' '.$quotation->number.' — '.$quotation->customer_name,
                'reference'           => $quotation->number,
                'payment_method'      => $data['payment_method'],
                'payment_reference'   => $data['payment_reference'] ?? null,
                'status'              => 'draft',
                'source'              => 'quotation',
                'source_id'           => $quotation->id,
                'recorded_by'         => $request->user()->id,
            ]);

            // Paying for it means the customer has taken the order.
            if (in_array($quotation->status, ['draft', 'sent'], true)) {
                $quotation->update(['status' => 'accepted']);
            }

            return $receipts->issueForOrder(
                $quotation, (int) $data['amount'], $data['payment_method'], $data['payment_reference'] ?? null,
                $tx->occurred_on, $tx, $request->user()->id,
            );
        });

        return response()->json([
            'message' => "Receipt {$receipt->number} issued. The payment awaits approval in the books.",
            'data'    => ['receipt_id' => $receipt->id, 'number' => $receipt->number],
        ], 201);
    }

    /* ── helpers ─────────────────────────────────────────────────────────── */

    private function validated(Request $request): array
    {
        return $request->validate($this->brandedRules() + $this->itemRules('name') + [
            'valid_until' => ['nullable', 'date'],
            'heading'     => ['nullable', Rule::in(Quotation::HEADINGS)],
        ]);
    }

    private function fields(array $data): array
    {
        $out = collect($data)->only([...Quotation::BRANDED_FIELDS, 'valid_until', 'notes'])->all();
        $out['issue_date'] = $data['issue_date'] ?? now()->toDateString();
        $out['tax_rate'] = $data['tax_rate'] ?? 0;
        $out['tax_inclusive'] = (bool) ($data['tax_inclusive'] ?? false);
        $out['heading'] = $data['heading'] ?? 'quotation';
        $out['discount_percent'] = isset($data['discount_percent']) && (float) $data['discount_percent'] > 0 ? round((float) $data['discount_percent'], 2) : null;

        return $out;
    }

    private function syncItems(Quotation $quotation, array $items): void
    {
        foreach (array_values($items) as $i => $row) {
            $quotation->items()->create([
                'position'   => $i,
                'name'       => $row['name'],
                'details'    => $row['details'] ?? null,
                'quantity'   => $row['quantity'],
                'unit'       => $row['unit'] ?? null,
                'unit_price' => $row['unit_price'],
                'line_total' => $row['quantity'] * $row['unit_price'],
            ]);
        }
        $quotation->recalcTotals();
    }

    private function shape(Quotation $x, bool $full = false): array
    {
        $out = [
            'id'            => $x->id,
            'number'        => $x->number,
            'business'      => $x->business,
            'status'        => $x->status,
            'heading'       => $x->heading,
            'is_expired'    => $x->isExpired(),
            'customer_name' => $x->customer_name,
            'customer_email' => $x->customer_email,
            'currency'      => $x->currency,
            'issue_date'    => optional($x->issue_date)->toDateString(),
            'valid_until'   => optional($x->valid_until)->toDateString(),
            'subtotal'      => $x->subtotal,
            'tax_total'     => $x->tax_total,
            'total'         => $x->total,
            'discount_amount' => (int) $x->discount_amount,
            'paid'          => $paid = (int) ($x->paid_sum ?? $x->receipts()->where('status', 'issued')->sum('amount')),
            'balance'       => max(0, (int) $x->total - $paid),
            'invoices'      => $x->invoices->map(fn (Invoice $i) => ['id' => $i->id, 'number' => $i->number, 'kind' => $i->kind, 'status' => $i->status])->all(),
        ];
        if ($full) {
            $out += $x->only([...Quotation::BRANDED_FIELDS, 'notes']) + [
                'items' => $x->items->map(fn ($it) => $it->only(['name', 'details', 'quantity', 'unit', 'unit_price', 'line_total']))->all(),
            ];
        }

        return $out;
    }
}
