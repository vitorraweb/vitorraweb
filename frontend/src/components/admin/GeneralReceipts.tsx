"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Pencil, Plus, Printer, X } from "lucide-react";
import { apiAdmin, auth, downloadFile, fetchBlob } from "@/lib/auth";
import { Empty } from "@/components/admin/admin-ui";

/* ─── Accounting → General receipts ───────────────────────────────────────────
   Money received from anyone, for anything. Finance types in who paid, how much,
   what for and how; the system numbers it (VHL-0001…) and stamps the date and
   time it was issued. The printout (customer copy + office copy) only needs a
   signature and the company stamp. A receipt can be corrected (its number and
   time stay) or voided (it stays on file, marked VOID). */

type Receipt = {
  id: number; number: string; issued_at: string; received_from: string; contact: string | null; currency: string;
  amount: number; amount_words: string; payment_for: string; business: string | null; payment_type: string | null;
  payment_method: string; payment_reference: string | null; document_number: string | null; balance: number | null;
  received_by: string | null; status: "issued" | "void";
};

const BUSINESSES = ["Fuel Eco Tech", "SEAL", "Coffee", "Logistics", "Batteries", "Other"];
const TYPES = ["Product sale", "Service", "Deposit", "Part payment", "Full payment", "Other"];
const METHODS = ["Cash", "Mobile Money", "Bank transfer", "Cheque", "Card"];
const BASE = "/admin/accounting/general-receipts";

const money = (cur: string, n: number) => (cur === "UGX" ? `UGX ${n.toLocaleString("en-US")}` : `${cur === "USD" ? "$" : "€"}${(n / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`);
const toMinor = (cur: string, s: string) => { const n = Number(String(s).replace(/,/g, "")) || 0; return cur === "UGX" ? Math.round(n) : Math.round(n * 100); };
const toMajor = (cur: string, n: number) => String(cur === "UGX" ? n : n / 100);
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kampala", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Print a PDF from the console: load it into a hidden frame and open the print dialog. */
async function printPdf(path: string): Promise<void> {
  const url = URL.createObjectURL(await fetchBlob(path));
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.src = url;
  frame.onload = () => { try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } catch { window.open(url, "_blank"); } };
  document.body.appendChild(frame);
  setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 120_000);
}

export function GeneralReceipts() {
  const [list, setList] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<Receipt | "new" | null>(null);

  const load = useCallback(async () => {
    try { setList((await apiAdmin<{ data: Receipt[] }>(`${BASE}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`)).data); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Could not load receipts."); }
    finally { setLoading(false); }
  }, [q]);
  useEffect(() => { const t = setTimeout(() => void load(), 250); return () => clearTimeout(t); }, [load]);

  const voidIt = async (r: Receipt) => {
    if (!confirm(`Void ${r.number}? It stays on file, marked VOID.`)) return;
    try { await apiAdmin(`${BASE}/${r.id}/void`, { method: "POST" }); await load(); setMsg(`${r.number} voided.`); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Could not void it."); }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <input className="c-input w-64" placeholder="Search number, payer or purpose…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="c-btn c-btn-primary ml-auto" onClick={() => { setMsg(""); setEditing("new"); }}><Plus className="w-4 h-4" />New receipt</button>
      </div>
      {msg && <p className="text-sm mb-3" style={{ color: /voided|Saved/.test(msg) ? "var(--o-success, #16A34A)" : "var(--o-danger)" }}>{msg}</p>}

      {editing && <ReceiptForm receipt={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setMsg(text); void load(); }} />}

      {loading ? <div className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>
        : list.length === 0 ? <Empty label="No receipts yet. Create the first with the button above." />
        : (
          <div className="space-y-2">
            {list.map((r) => (
              <div key={r.id} className="bg-white rounded-[14px] border border-black/[0.05] p-4 flex items-center gap-3 flex-wrap" style={r.status === "void" ? { opacity: 0.6 } : undefined}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-ink" style={r.status === "void" ? { textDecoration: "line-through" } : undefined}>{r.number}</span>
                    {r.status === "void" && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: "rgba(192,57,43,0.1)", color: "var(--o-danger)" }}>void</span>}
                    <span className="text-[12px] text-ink-muted">{when(r.issued_at)}</span>
                  </div>
                  <p className="text-xs text-ink-muted">{r.received_from} · <b className="text-ink">{money(r.currency, r.amount)}</b> · {r.payment_method}{r.business ? ` · ${r.business}` : ""} · {r.payment_for}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" className="c-btn" onClick={() => void printPdf(`${BASE}/${r.id}/pdf`).catch((e) => setMsg(e.message))}><Printer className="w-4 h-4" />Print</button>
                  <button type="button" className="c-btn" onClick={() => void downloadFile(`${BASE}/${r.id}/pdf`, `${r.number}.pdf`)}><Download className="w-4 h-4" />PDF</button>
                  {r.status !== "void" && <button type="button" className="c-btn c-btn-ghost" aria-label={`Edit ${r.number}`} onClick={() => { setMsg(""); setEditing(r); }}><Pencil className="w-4 h-4" /></button>}
                  {r.status !== "void" && <button type="button" className="c-btn c-btn-ghost" aria-label={`Void ${r.number}`} title="Void" onClick={() => void voidIt(r)}><X className="w-4 h-4" style={{ color: "var(--o-danger)" }} /></button>}
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

function ReceiptForm({ receipt, onClose, onSaved }: { receipt: Receipt | null; onClose: () => void; onSaved: (text: string) => void }) {
  const cur0 = receipt?.currency ?? "UGX";
  const [currency, setCurrency] = useState(cur0);
  const [from, setFrom] = useState(receipt?.received_from ?? "");
  const [contact, setContact] = useState(receipt?.contact ?? "");
  const [amount, setAmount] = useState(receipt ? toMajor(cur0, receipt.amount) : "");
  const [paymentFor, setPaymentFor] = useState(receipt?.payment_for ?? "");
  const [business, setBusiness] = useState(receipt?.business ?? "");
  const [type, setType] = useState(receipt?.payment_type ?? "");
  const [method, setMethod] = useState(receipt?.payment_method ?? "Cash");
  const [reference, setReference] = useState(receipt?.payment_reference ?? "");
  const [docNo, setDocNo] = useState(receipt?.document_number ?? "");
  const [balance, setBalance] = useState(receipt?.balance != null ? toMajor(cur0, receipt.balance) : "");
  const [receivedBy, setReceivedBy] = useState(receipt?.received_by ?? auth.getUser()?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (then: "none" | "print" | "pdf") => {
    setError("");
    if (!from.trim()) { setError("Who was the money received from?"); return; }
    if (toMinor(currency, amount) <= 0) { setError("Enter the amount received."); return; }
    if (!paymentFor.trim()) { setError("What is the payment for?"); return; }
    setBusy(true);
    try {
      const body = JSON.stringify({
        received_from: from.trim(), contact: contact.trim() || null, currency, amount: toMinor(currency, amount),
        payment_for: paymentFor.trim(), business: business || null, payment_type: type || null, payment_method: method,
        payment_reference: reference.trim() || null, document_number: docNo.trim() || null,
        balance: balance.trim() === "" ? null : toMinor(currency, balance), received_by: receivedBy.trim() || null,
      });
      const r = receipt
        ? await apiAdmin<{ data: Receipt }>(`${BASE}/${receipt.id}`, { method: "PATCH", body })
        : await apiAdmin<{ data: Receipt }>(BASE, { method: "POST", body });
      const path = `${BASE}/${r.data.id}/pdf`;
      if (then === "print") await printPdf(path);
      if (then === "pdf") await downloadFile(path, `${r.data.number}.pdf`);
      onSaved(`Saved ${r.data.number} (${money(r.data.currency, r.data.amount)}).`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the receipt."); setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[5vh] pb-6 overflow-y-auto" role="dialog" aria-modal="true" aria-label={receipt ? `Edit ${receipt.number}` : "New receipt"}>
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-paper border border-line rounded-edge shadow-xl">
        <div className="flex items-center justify-between px-5 py-3 border-b border-line">
          <span className="text-[15px] text-ink font-semibold">{receipt ? `Edit ${receipt.number}` : "New receipt"}</span>
          <button onClick={onClose} className="c-icon-btn" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 text-[13px]">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">Received from<input className="c-input w-full mt-1" maxLength={150} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Person or company" /></label>
            <label className="block">Phone or email <span className="opacity-70">(optional)</span><input className="c-input w-full mt-1" maxLength={150} value={contact} onChange={(e) => setContact(e.target.value)} /></label>
          </div>
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
            <label className="block">Currency
              <select className="c-input w-full mt-1" value={currency} onChange={(e) => setCurrency(e.target.value)}>{["UGX", "USD", "EUR"].map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="block">Amount received<input className="c-input w-full mt-1 tabular-nums" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></label>
          </div>
          <label className="block">Being payment for<input className="c-input w-full mt-1" maxLength={500} value={paymentFor} onChange={(e) => setPaymentFor(e.target.value)} placeholder="e.g. FET-PRO-FI device, installed" /></label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">Business
              <select className="c-input w-full mt-1" value={business} onChange={(e) => setBusiness(e.target.value)}><option value="">—</option>{BUSINESSES.map((b) => <option key={b}>{b}</option>)}</select>
            </label>
            <label className="block">Type
              <select className="c-input w-full mt-1" value={type} onChange={(e) => setType(e.target.value)}><option value="">—</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <label className="block">Paid by
              <select className="c-input w-full mt-1" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
            </label>
            <label className="block">Reference / cheque no. <span className="opacity-70">(optional)</span><input className="c-input w-full mt-1" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} placeholder={method === "Cash" ? "" : "Transaction ID"} /></label>
            <label className="block">Invoice / order no. <span className="opacity-70">(optional)</span><input className="c-input w-full mt-1" maxLength={60} value={docNo} onChange={(e) => setDocNo(e.target.value)} /></label>
            <label className="block">Balance remaining <span className="opacity-70">(optional)</span><input className="c-input w-full mt-1 tabular-nums" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="Leave blank if none" /></label>
            <label className="block">Received by<input className="c-input w-full mt-1" maxLength={120} value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} /></label>
          </div>
          <p className="text-[12px] text-ink-muted">
            {receipt ? <>Issued {when(receipt.issued_at)}. The number and date stay the same when you correct it.</> : <>The receipt number, date and time are added when you save. After printing, it only needs a signature and the company stamp.</>}
          </p>
          {toMinor(currency, amount) > 0 && <p className="text-[13px]">Amount: <b className="tabular-nums">{money(currency, toMinor(currency, amount))}</b></p>}
          {error && <p className="text-[13px]" style={{ color: "var(--o-danger)" }}>{error}</p>}
        </div>

        <div className="flex flex-wrap justify-end gap-2 px-5 py-3 border-t border-line">
          <button type="button" onClick={onClose} className="c-btn">Cancel</button>
          <button type="button" disabled={busy} onClick={() => void save("none")} className="c-btn">{busy && <Loader2 className="w-4 h-4 animate-spin" />}Save</button>
          <button type="button" disabled={busy} onClick={() => void save("pdf")} className="c-btn"><Download className="w-4 h-4" />Save &amp; download PDF</button>
          <button type="button" disabled={busy} onClick={() => void save("print")} className="c-btn c-btn-primary"><Printer className="w-4 h-4" />Save &amp; print</button>
        </div>
      </div>
    </div>
  );
}
