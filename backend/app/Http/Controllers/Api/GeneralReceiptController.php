<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GeneralReceipt;
use App\Models\Setting;
use App\Support\AmountInWords;
use App\Support\Audit;
use App\Support\BrandedDocument;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/**
 * Console → Accounting → General receipts: Finance types in who paid, how much,
 * what for and how; the system numbers it (VHL-0001…), stamps the date and time
 * it was issued, and prints it (customer copy + office copy) ready to sign and
 * stamp. A receipt can be corrected until it is voided; its number and issue
 * time never change. A voided one stays on file, marked VOID.
 */
class GeneralReceiptController extends Controller
{
    private const TZ = 'Africa/Kampala';

    public function index(Request $request): JsonResponse
    {
        $f = $request->validate(['q' => ['nullable', 'string', 'max:100']]);

        $rows = GeneralReceipt::query()
            ->when($f['q'] ?? null, fn ($q, $t) => $q->where(fn ($w) => $w->where('number', 'like', "%{$t}%")
                ->orWhere('received_from', 'like', "%{$t}%")->orWhere('payment_for', 'like', "%{$t}%")))
            ->latest('issued_at')->latest('id')->limit(300)->get();

        return response()->json(['data' => $rows->map(fn (GeneralReceipt $r) => $this->shape($r))]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        // Two people saving at the same moment could draw the same number; the
        // unique index refuses the second, which then takes the next one.
        for ($try = 1; ; $try++) {
            try {
                $r = GeneralReceipt::create($data + [
                    'number' => GeneralReceipt::nextNumber(),
                    'issued_at' => now(),
                    'created_by' => $request->user()->id,
                    'status' => 'issued',
                ]);
                break;
            } catch (UniqueConstraintViolationException $e) {
                if ($try >= 3) {
                    throw $e;
                }
            }
        }
        Audit::log('general_receipt.create', "Receipt {$r->number}: {$r->currency} {$r->amount} from {$r->received_from}", $r);

        return response()->json(['data' => $this->shape($r)], 201);
    }

    public function update(Request $request, GeneralReceipt $receipt): JsonResponse
    {
        abort_if($receipt->status === 'void', 422, 'This receipt is void.');
        $receipt->update($this->validated($request));
        Audit::log('general_receipt.update', "Changed receipt {$receipt->number}", $receipt);

        return response()->json(['data' => $this->shape($receipt->fresh())]);
    }

    public function void(GeneralReceipt $receipt): JsonResponse
    {
        $receipt->update(['status' => 'void']);
        Audit::log('general_receipt.void', "Voided receipt {$receipt->number}", $receipt);

        return response()->json(['data' => $this->shape($receipt)]);
    }

    public function pdf(GeneralReceipt $receipt): Response
    {
        File::ensureDirectoryExists(storage_path('fonts'));
        $c = $receipt->currency;
        $at = $receipt->issued_at->copy()->setTimezone(self::TZ);

        return Pdf::loadView('documents.general-receipt', ['d' => [
            'art' => resource_path('document-art'),
            // The website's number, as Finance asked for this receipt.
            'company' => ['phone' => '+256 740 026 294', 'email' => 'support@vitorra.org',
                'tin' => Setting::resolved()['company_tin'] ?? ''] + BrandedDocument::COMPANY,
            'r' => $receipt,
            'date' => $at->format('d F Y'),
            'time' => $at->format('g:i A'),
            'amount' => BrandedDocument::money($c, $receipt->amount),
            'words' => AmountInWords::format($receipt->amount, $c),
            'balance' => $receipt->balance === null ? null : BrandedDocument::money($c, $receipt->balance),
            'void' => $receipt->status === 'void',
        ]])->setPaper('a4')->setOption('dpi', 96)->setOption('defaultFont', 'DejaVu Sans')
            ->setOption('isFontSubsettingEnabled', true)
            ->download($receipt->number.'.pdf');
    }

    private function validated(Request $request): array
    {
        $d = $request->validate([
            'received_from' => ['required', 'string', 'max:150'],
            'contact' => ['nullable', 'string', 'max:150'],
            'currency' => ['nullable', Rule::in(['UGX', 'USD', 'EUR'])],
            'amount' => ['required', 'integer', 'min:1'],
            'payment_for' => ['required', 'string', 'max:500'],
            'business' => ['nullable', Rule::in(GeneralReceipt::BUSINESSES)],
            'payment_type' => ['nullable', Rule::in(GeneralReceipt::TYPES)],
            'payment_method' => ['required', Rule::in(GeneralReceipt::METHODS)],
            'payment_reference' => ['nullable', 'string', 'max:120'],
            'document_number' => ['nullable', 'string', 'max:60'],
            'balance' => ['nullable', 'integer', 'min:0'],
            'received_by' => ['nullable', 'string', 'max:120'],
        ]);
        $t = fn (?string $v) => ($v = trim((string) $v)) === '' ? null : $v;

        return [
            'received_from' => trim($d['received_from']),
            'contact' => $t($d['contact'] ?? null),
            'currency' => $d['currency'] ?? 'UGX',
            'amount' => (int) $d['amount'],
            'payment_for' => trim($d['payment_for']),
            'business' => $d['business'] ?? null,
            'payment_type' => $d['payment_type'] ?? null,
            'payment_method' => $d['payment_method'],
            'payment_reference' => $t($d['payment_reference'] ?? null),
            'document_number' => $t($d['document_number'] ?? null),
            'balance' => isset($d['balance']) ? (int) $d['balance'] : null,
            'received_by' => $t($d['received_by'] ?? null) ?? $request->user()->name,
        ];
    }

    private function shape(GeneralReceipt $r): array
    {
        return [
            'id' => $r->id, 'number' => $r->number, 'issued_at' => $r->issued_at->toIso8601String(),
            'received_from' => $r->received_from, 'contact' => $r->contact, 'currency' => $r->currency,
            'amount' => $r->amount, 'amount_words' => AmountInWords::format($r->amount, $r->currency),
            'payment_for' => $r->payment_for, 'business' => $r->business, 'payment_type' => $r->payment_type,
            'payment_method' => $r->payment_method, 'payment_reference' => $r->payment_reference,
            'document_number' => $r->document_number, 'balance' => $r->balance,
            'received_by' => $r->received_by, 'status' => $r->status,
        ];
    }
}
