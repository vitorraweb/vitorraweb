{{--
    General receipt (Console → Accounting → General receipts): money received from anyone,
    for anything. Everything is typed in the console; the paper copy is only signed and stamped.
    One A4 sheet: the customer's copy on top, the office copy below, a cut line between.
--}}
@php($r = $d['r'])
@php($c = $d['company'])
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
    @font-face { font-family: 'Open Sans'; font-weight: normal; src: url('{{ $d['art'] }}/fonts/OpenSans-Regular.ttf') format('truetype'); }
    @font-face { font-family: 'Open Sans'; font-weight: bold; src: url('{{ $d['art'] }}/fonts/OpenSans-Bold.ttf') format('truetype'); }
    @page { margin: 22px 34px; }
    body { margin: 0; font-family: 'Open Sans', DejaVu Sans, sans-serif; color: #1c1c1c; font-size: 10px; line-height: 1.4; }
    table { border-collapse: collapse; }
    td { padding: 0; vertical-align: top; }
    .w { width: 100%; }
    .rc { height: 492px; position: relative; }
    .co { text-align: right; font-size: 8.5px; color: #3a3a3a; line-height: 1.5; }
    .co b { font-size: 11.5px; color: #111; letter-spacing: .03em; }
    .rule { height: 2.5px; background: #b8862b; margin-top: 6px; }
    .rule2 { height: 1px; background: #d8d2c4; margin-top: 1.5px; }
    .title { font-size: 21px; font-weight: bold; letter-spacing: .2em; color: #111; }
    .copy { font-size: 8px; letter-spacing: .14em; text-transform: uppercase; color: #9c6416; }
    .meta td { padding: 2px 0 2px 12px; font-size: 10px; }
    .meta .k { color: #6b6b6b; text-align: right; font-size: 8px; letter-spacing: .08em; text-transform: uppercase; padding-top: 4px; }
    .meta .v { font-weight: bold; text-align: right; white-space: nowrap; }
    .no { color: #9c6416; font-size: 12px; }
    .f td { padding: 6px 0 0; }
    .f .k { width: 118px; font-size: 8px; letter-spacing: .08em; text-transform: uppercase; color: #6b6b6b; padding-top: 8px; white-space: nowrap; }
    .f .v { font-size: 11px; border-bottom: 1px solid #e4dfd3; padding-bottom: 3px; }
    .words { font-style: italic; }
    .amt { border: 2px solid #111; padding: 6px 10px; text-align: right; }
    .amt .cur { font-size: 7.5px; letter-spacing: .1em; text-transform: uppercase; color: #6b6b6b; }
    .amt .fig { font-size: 19px; font-weight: bold; color: #111; white-space: nowrap; line-height: 1.2; }
    .sig td { font-size: 8.5px; color: #3a3a3a; padding-right: 22px; vertical-align: bottom; }
    .sl { border-bottom: 1px solid #8a8a8a; height: 30px; margin-bottom: 3px; }
    .nm { font-size: 10.5px; color: #111; height: 30px; border-bottom: 1px solid #8a8a8a; margin-bottom: 3px; padding-top: 14px; box-sizing: border-box; }
    .ty { position: absolute; left: 0; right: 0; bottom: 0; text-align: center; font-size: 9.5px; color: #9c6416; font-weight: bold; }
    .ty span { color: #8a8a8a; font-weight: normal; font-size: 8px; }
    .cut { border-top: 1px dashed #9a9a9a; margin: 12px 0 14px; text-align: center; font-size: 7.5px; color: #9a9a9a; height: 0; }
    .cut span { background: #fff; padding: 0 8px; position: relative; top: -6px; }
    .void { position: absolute; top: 170px; left: 120px; font-size: 96px; font-weight: bold; color: rgba(180, 35, 24, .14); transform: rotate(-20deg); letter-spacing: .1em; }
</style>
</head>
<body>
@foreach(['Original · Customer copy', 'Duplicate · Office copy'] as $i => $copy)
    @if($i === 1)<div class="cut"><span>cut here</span></div>@endif
    <div class="rc">
        @if($d['void'])<div class="void">VOID</div>@endif
        <table class="w"><tr>
            <td style="width:34%;"><img src="{{ $d['art'] }}/logo.png" style="height:52px;"></td>
            <td class="co">
                <b>{{ strtoupper($c['name']) }}</b><br>
                {{ implode(' ', $c['address']) }}<br>
                Tel: {{ $c['phone'] }} &nbsp;·&nbsp; {{ $c['email'] }} &nbsp;·&nbsp; vitorra.org
                @if(!empty($c['tin']))<br>TIN: {{ $c['tin'] }}@endif
            </td>
        </tr></table>
        <div class="rule"></div><div class="rule2"></div>

        <table class="w" style="margin-top:7px;"><tr>
            <td><span class="title">RECEIPT</span><br><span class="copy">{{ $copy }}</span></td>
            <td>
                <table class="meta" style="margin-left:auto;">
                    <tr><td class="k">Receipt No.</td><td class="v no">{{ $r->number }}</td></tr>
                    <tr><td class="k">Date</td><td class="v">{{ $d['date'] }}</td></tr>
                    <tr><td class="k">Time</td><td class="v">{{ $d['time'] }}</td></tr>
                </table>
            </td>
        </tr></table>

        <table class="w" style="margin-top:4px;"><tr>
            <td style="padding-right:18px;">
                <table class="w f">
                    <tr><td class="k">Received from</td><td class="v"><b>{{ $r->received_from }}</b>@if($r->contact) &nbsp;<span style="color:#6b6b6b; font-size:9.5px;">{{ $r->contact }}</span>@endif</td></tr>
                    <tr><td class="k">The sum of</td><td class="v words">{{ $d['words'] }}</td></tr>
                    <tr><td class="k">Being payment for</td><td class="v">{{ $r->payment_for }}</td></tr>
                    @if($r->business || $r->payment_type)
                        <tr><td class="k">Business · Type</td><td class="v">{{ collect([$r->business, $r->payment_type])->filter()->implode(' · ') }}</td></tr>
                    @endif
                    <tr><td class="k">Paid by</td><td class="v">{{ $r->payment_method }}@if($r->payment_reference) &nbsp;·&nbsp; Ref. {{ $r->payment_reference }}@endif</td></tr>
                    @if($r->document_number)
                        <tr><td class="k">Invoice / Order No.</td><td class="v">{{ $r->document_number }}</td></tr>
                    @endif
                    @if($d['balance'] !== null)
                        <tr><td class="k">Balance remaining</td><td class="v">{{ $d['balance'] }}</td></tr>
                    @endif
                </table>
            </td>
            <td style="width:200px; padding-top:8px;">
                <div class="amt">
                    <div class="cur">Amount received</div>
                    <div class="fig">{{ $d['amount'] }}</div>
                </div>
            </td>
        </tr></table>

        <table class="w sig" style="margin-top:26px;"><tr>
            <td style="width:40%;"><div class="nm">{{ $r->received_by }}</div>Received by</td>
            <td style="width:32%;"><div class="sl"></div>Signature</td>
            <td></td>
        </tr></table>

        <div class="ty">Thank you for your business. &nbsp;·&nbsp; <span>Not valid without signature and company stamp.</span></div>
    </div>
@endforeach
</body>
</html>
