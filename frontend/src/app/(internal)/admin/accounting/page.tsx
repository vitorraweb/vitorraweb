"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { Loader2, Check, X, Plus, Download, Wallet, Landmark, Banknote, Sparkles, Send, FileText, Repeat, Trash2, Paperclip } from "lucide-react";
import { apiAdmin, uploadAdmin, downloadFile, auth, canAccess } from "@/lib/auth";
import { PageHeader, Empty } from "@/components/admin/admin-ui";
import { GraphView, KpiTile } from "@/components/admin/reporting";
import { Stock } from "@/components/admin/FetStock";
import { SendDocumentDialog } from "@/components/admin/SendDocument";
import { ReceiptInbox } from "@/components/admin/ReceiptInbox";
import { PettyCash } from "@/components/admin/PettyCash";
import { GeneralReceipts } from "@/components/admin/GeneralReceipts";
import { InvoiceReceipts, PaymentReceiptsRegister, RecordPaymentDialog } from "@/components/admin/PaymentReceipts";
import { discountOff } from "@/lib/documents";

const CURRENCIES = ["UGX", "USD", "EUR"];
const money = (c: string, a: number) => (c === "UGX" ? `UGX ${a.toLocaleString()}` : `${c === "USD" ? "$" : "€"}${(a / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`);
const cls = "w-full text-sm rounded-xl px-3 py-2 border outline-none focus:border-[var(--o-accent)]";
const st = { borderColor: "rgba(0,0,0,0.12)", background: "var(--o-surface)", color: "var(--o-text)" } as const;

type Tab = "overview" | "receipts" | "invoices" | "payments" | "general" | "petty" | "transactions" | "accounts" | "bills" | "budgets" | "recurring" | "stock";

export default function AccountingPage() {
  // ?tab= deep-links straight to a section (command palette, emails).
  const [tab, setTabState] = useState<Tab>(() => {
    const t = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return (t && ["overview", "receipts", "invoices", "payments", "general", "petty", "transactions", "accounts", "bills", "budgets", "recurring", "stock"].includes(t) ? t : "overview") as Tab;
  });
  const setTab = (t: Tab) => {
    setTabState(t);
    try { window.history.replaceState(null, "", t === "overview" ? window.location.pathname : `?tab=${t}`); } catch { /* */ }
  };
  const canApprove = canAccess(auth.getUser(), { module: "accounting_approve" });

  const tabs: [Tab, string][] = [["overview", "Overview"], ["receipts", "Receipts"], ["invoices", "Invoices"], ["payments", "Payment receipts"], ["general", "General receipts"], ["petty", "Petty cash"], ["transactions", "Transactions"], ["accounts", "Accounts"], ["bills", "Bills"], ["budgets", "Budgets"], ["recurring", "Recurring"], ["stock", "Stock"]];

  return (
    <div className="pb-12">
      <PageHeader title="Accounting" subtitle={canApprove ? "Money in, money out, and where the business stands." : "Record transactions and bills — a senior officer approves them."} />
      <div role="tablist" aria-label="Accounting sections" className="c-tabs mb-5">
        {tabs.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="c-tab">{label}</button>
        ))}
      </div>
      {tab === "overview" && <Overview />}
      {tab === "receipts" && <ReceiptInbox />}
      {tab === "invoices" && <Invoices canApprove={canApprove} />}
      {tab === "payments" && <PaymentReceiptsRegister />}
      {tab === "general" && <GeneralReceipts />}
      {tab === "petty" && <PettyCash />}
      {tab === "transactions" && <Transactions canApprove={canApprove} />}
      {tab === "accounts" && <Accounts canApprove={canApprove} />}
      {tab === "bills" && <Bills canApprove={canApprove} />}
      {tab === "budgets" && <Budgets canApprove={canApprove} />}
      {tab === "recurring" && <Recurring canApprove={canApprove} />}
      {tab === "stock" && <Stock canApprove={canApprove} />}
    </div>
  );
}

/* ── Overview / reports ───────────────────────────────────────────────── */

type Report = {
  period_label: string;
  income: { by_currency: Record<string, number>; by_category: { name: string; currency: string; amount: number }[] };
  expense: { by_currency: Record<string, number>; by_category: { name: string; currency: string; amount: number }[] };
  net: Record<string, number>;
  by_sector: { sector: string; currency: string; income: number; expense: number; net: number }[];
  cash: { accounts: { name: string; type: string; currency: string; balance: number }[]; by_currency: Record<string, number> };
  payables: Record<string, number>;
};

type Vat = { by_currency: Record<string, { output: number; input: number; payable: number }> };

function Overview() {
  const [period, setPeriod] = useState("mtd");
  const [r, setR] = useState<Report | null>(null);
  const [vat, setVat] = useState<Vat | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, v] = await Promise.all([
        apiAdmin<{ data: Report }>(`/admin/accounting/reports?period=${period}`),
        apiAdmin<{ data: Vat }>(`/admin/accounting/vat-report?period=${period}`).catch(() => ({ data: { by_currency: {} } as Vat })),
      ]);
      setR(res.data); setVat(v.data);
    } catch { setR(null); } finally { setLoading(false); }
  }, [period]);
  useEffect(() => { load(); }, [load]);

  if (loading || !r) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  const nonZero = CURRENCIES.filter((c) => r.income.by_currency[c] || r.expense.by_currency[c] || r.cash.by_currency[c] || r.payables[c]);
  const cur = nonZero.length ? nonZero : ["UGX"];

  const vatRows = vat ? Object.entries(vat.by_currency) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="o-seg" role="group" aria-label="Period">
          {[["mtd", "This month"], ["last_month", "Last month"], ["week", "Last 7 days"]].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={period === v} onClick={() => setPeriod(v)}>{l}</button>
          ))}
        </div>
        <span className="text-[13.5px] text-ink-muted">Showing <strong className="text-ink">{r.period_label}</strong></span>
        <button onClick={() => downloadFile("/admin/accounting/transactions/export", `vitorra-transactions-${new Date().toISOString().slice(0, 10)}.csv`)} className="c-btn ml-auto"><Download className="w-4 h-4" />Export for accountant</button>
      </div>

      {/* Profit & loss — per currency, never summed across currencies */}
      {cur.map((c) => (
        <div key={c} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile label={`Income · ${c}`} value={money(c, r.income.by_currency[c] ?? 0)} />
          <KpiTile label={`Expenses · ${c}`} value={money(c, r.expense.by_currency[c] ?? 0)} />
          <KpiTile label={`Net profit · ${c}`} value={money(c, r.net[c] ?? 0)} sub={(r.net[c] ?? 0) < 0 ? "Spending exceeded income" : "Income less expenses"} />
          <KpiTile label={`Cash on hand · ${c}`} value={money(c, r.cash.by_currency[c] ?? 0)} sub={r.payables[c] ? `Owed to suppliers: ${money(c, r.payables[c])}` : "No unpaid bills"} />
        </div>
      ))}

      {cur.map((c) => {
        const inc = r.income.by_category.filter((x) => x.currency === c);
        const exp = r.expense.by_category.filter((x) => x.currency === c);
        const sec = r.by_sector.filter((x) => x.currency === c);
        if (!inc.length && !exp.length && !sec.length) return null;
        const fmt = (v: number) => money(c, v);
        return (
          <div key={`charts-${c}`} className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <GraphView title={`Income by category · ${c}`} rows={inc.map((x) => ({ label: x.name, values: { amount: x.amount } }))} measures={[{ key: "amount", label: "Income", format: fmt }]} types={["pie", "bar"]} defaultType="pie" empty="No approved income in this period." />
            <GraphView title={`Expenses by category · ${c}`} rows={exp.map((x) => ({ label: x.name, values: { amount: x.amount } }))} measures={[{ key: "amount", label: "Expenses", format: fmt }]} types={["pie", "bar"]} defaultType="pie" empty="No approved spending in this period." />
            <GraphView title={`By business line · ${c}`} rows={sec.map((x) => ({ label: x.sector, values: { income: x.income, expense: x.expense } }))} series={[{ key: "income", label: "Income" }, { key: "expense", label: "Expenses" }]} types={["bar"]} format={fmt} empty="No sector-tagged activity yet." />
          </div>
        );
      })}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Cash position */}
        <Panel icon={Wallet} title="Cash on hand">
          {r.cash.accounts.length === 0 ? <p className="text-sm" style={{ color: "var(--o-faint)" }}>No accounts yet — add them under Accounts.</p> : (
            <div className="space-y-1.5">
              {r.cash.accounts.map((a, i) => (
                <div key={i} className="flex justify-between text-sm"><span style={{ color: "var(--o-text-2)" }}>{a.name}</span><span className="tabular-nums font-medium" style={{ color: "var(--o-text)" }}>{money(a.currency, a.balance)}</span></div>
              ))}
              <div className="flex justify-between pt-2 mt-1 border-t text-sm font-semibold" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
                <span style={{ color: "var(--o-text)" }}>Total</span>
                <span className="tabular-nums" style={{ color: "var(--o-accent-text)" }}>{cur.map((c) => r.cash.by_currency[c] ? money(c, r.cash.by_currency[c]) : null).filter(Boolean).join(" · ") || money("UGX", 0)}</span>
              </div>
            </div>
          )}
        </Panel>

        {/* Payables + per sector */}
        <Panel icon={Banknote} title="Owed to suppliers (unpaid bills)">
          <p className="text-lg font-bold mb-3" style={{ color: "var(--o-danger)" }}>{cur.map((c) => r.payables[c] ? money(c, r.payables[c]) : null).filter(Boolean).join(" · ") || money("UGX", 0)}</p>
          <p className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: "var(--o-faint)" }}>Profit by business line</p>
          {r.by_sector.length === 0 ? <p className="text-sm" style={{ color: "var(--o-faint)" }}>No sector-tagged activity yet.</p> : (
            <div className="space-y-1 text-sm">
              {r.by_sector.map((s, i) => (
                <div key={i} className="flex justify-between"><span style={{ color: "var(--o-text-2)" }}>{s.sector} · {s.currency}</span><span className="tabular-nums" style={{ color: s.net >= 0 ? "var(--o-success)" : "var(--o-danger)" }}>{money(s.currency, s.net)}</span></div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* VAT summary */}
      {vatRows.length > 0 && (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-6 mt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] mb-3" style={{ color: "var(--o-faint)" }}>VAT this period</h3>
          <div className="space-y-1.5 text-sm">
            {vatRows.map(([c, v]) => (
              <div key={c} className="flex justify-between">
                <span style={{ color: "var(--o-text-2)" }}>{c}: charged {money(c, v.output)} − paid {money(c, v.input)}</span>
                <span className="tabular-nums font-semibold" style={{ color: v.payable >= 0 ? "var(--o-danger)" : "var(--o-success)" }}>{v.payable >= 0 ? "Payable " : "Reclaim "}{money(c, Math.abs(v.payable))}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Transactions ─────────────────────────────────────────────────────── */

type Tx = { id: number; type: string; account: string | null; to_account: string | null; category: string | null; sector: string | null; currency: string; amount: number; occurred_on: string; description: string | null; status: string; has_receipt: boolean };
type Acct = { id: number; name: string; type: string; currency: string; opening_balance: number; is_active: boolean; balance: number };
type Cat = { id: number; name: string; kind: string; is_active: boolean };

const TX_STATUS: Record<string, { bg: string; fg: string }> = {
  draft: { bg: "rgba(197,178,122,0.16)", fg: "var(--o-accent-text)" }, approved: { bg: "rgba(34,197,94,0.12)", fg: "var(--o-success)" }, void: { bg: "rgba(0,0,0,0.06)", fg: "var(--o-faint)" },
};

function Transactions({ canApprove }: { canApprove: boolean }) {
  const [list, setList] = useState<Tx[]>([]);
  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [sectors, setSectors] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ type: "expense", finance_account_id: "", transfer_to_account_id: "", finance_category_id: "", sector: "", amount: "", vat_rate: "", occurred_on: new Date().toISOString().slice(0, 10), description: "" });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [waiting, setWaiting] = useState(0); // drafts awaiting a senior officer's approval

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(); if (status) params.set("status", status);
      const [tx, ac, ca, drafts] = await Promise.all([
        apiAdmin<{ data: Tx[]; sectors: string[] }>(`/admin/accounting/transactions?${params}`),
        apiAdmin<{ data: Acct[] }>("/admin/accounting/accounts"),
        apiAdmin<{ data: Cat[] }>("/admin/accounting/categories"),
        status === "draft" ? Promise.resolve(null) : apiAdmin<{ data: Tx[] }>("/admin/accounting/transactions?status=draft").catch(() => null),
      ]);
      setList(tx.data); setSectors(tx.sectors); setAccounts(ac.data); setCats(ca.data);
      setWaiting(status === "draft" ? tx.data.length : drafts?.data.length ?? 0);
    } catch { setList([]); } finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    setMsg("");
    if (!form.finance_account_id || !form.amount) { setMsg("Account and amount are required."); return; }
    setAdding(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
      if (receipt) fd.append("receipt", receipt);
      await uploadAdmin("/admin/accounting/transactions", fd);
      setForm({ ...form, amount: "", description: "", vat_rate: "" }); setReceipt(null);
      load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
    finally { setAdding(false); }
  };

  // sevDesk-style "document capture" — read the receipt and pre-fill the form.
  const autofill = async () => {
    if (!receipt) { setMsg("Choose a receipt file first."); return; }
    setExtracting(true); setMsg("");
    try {
      const fd = new FormData(); fd.append("file", receipt);
      const res = await uploadAdmin<{ data: { vendor: string; date: string | null; amount_minor: number; vat_rate: number; description: string } | null }>("/admin/accounting/extract-receipt", fd);
      const d = res.data;
      if (!d) { setMsg("Couldn't read that receipt — please fill it in manually (or set the AI key)."); return; }
      setForm((f) => ({
        ...f,
        amount: d.amount_minor ? String(d.amount_minor) : f.amount,
        description: [d.vendor, d.description].filter(Boolean).join(" — ") || f.description,
        occurred_on: d.date ?? f.occurred_on,
        vat_rate: d.vat_rate ? String(d.vat_rate) : f.vat_rate,
      }));
      setMsg("Filled from the receipt — please check the amount and pick a category.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Couldn't read receipt."); }
    finally { setExtracting(false); }
  };

  const act = async (id: number, action: "approve" | "void") => {
    try { await apiAdmin(`/admin/accounting/transactions/${id}/${action}`, { method: "POST" }); load(); } catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  const incomeCats = cats.filter((c) => c.kind === "income" && c.is_active);
  const expenseCats = cats.filter((c) => c.kind === "expense" && c.is_active);
  const pickCats = form.type === "income" ? incomeCats : expenseCats;

  return (
    <div>
      {/* Record form */}
      <div className="bg-white rounded-[20px] border border-black/[0.06] p-5 mb-5">
        <p className="text-sm font-bold uppercase tracking-wide mb-3" style={{ color: "var(--o-text)" }}>Record a transaction</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={cls} style={st}>
            <option value="expense">Money out</option><option value="income">Money in</option><option value="transfer">Transfer</option>
          </select>
          <select value={form.finance_account_id} onChange={(e) => setForm({ ...form, finance_account_id: e.target.value })} className={cls} style={st}>
            <option value="">{form.type === "transfer" ? "From account…" : "Account…"}</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
          </select>
          {form.type === "transfer" ? (
            <select value={form.transfer_to_account_id} onChange={(e) => setForm({ ...form, transfer_to_account_id: e.target.value })} className={cls} style={st}>
              <option value="">To account…</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
            </select>
          ) : (
            <select value={form.finance_category_id} onChange={(e) => setForm({ ...form, finance_category_id: e.target.value })} className={cls} style={st}>
              <option value="">Category…</option>
              {pickCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          <input type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount (e.g. UGX 50000 → 50000)" className={cls} style={st} />
          {form.type !== "transfer" && (
            <input type="number" min={0} max={100} value={form.vat_rate} onChange={(e) => setForm({ ...form, vat_rate: e.target.value })} placeholder="VAT % (optional)" className={cls} style={st} />
          )}
          <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className={cls} style={st}>
            <option value="">Sector (optional)…</option>
            {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="date" value={form.occurred_on} onChange={(e) => setForm({ ...form, occurred_on: e.target.value })} className={cls} style={st} />
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" className={`${cls} sm:col-span-2`} style={st} />
        </div>
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          <label className="c-btn cursor-pointer max-w-full">
            <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{receipt ? receipt.name : "Attach receipt"}</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="sr-only" />
          </label>
          {receipt && form.type !== "transfer" && (
            <button onClick={autofill} disabled={extracting} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: "rgba(197,178,122,0.16)", color: "var(--o-accent-text)" }}>{extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}Auto-fill from receipt</button>
          )}
          <button onClick={submit} disabled={adding} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full ml-auto" style={{ background: "var(--o-inverse)", color: "#fff", opacity: adding ? 0.6 : 1 }}>{adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}Record (draft)</button>
        </div>
        {msg && <p className="text-sm mt-2" style={{ color: /Filled|recorded/.test(msg) ? "var(--o-success)" : "var(--o-danger)" }}>{msg}</p>}
        <p className="text-[11px] mt-2" style={{ color: "var(--o-faint)" }}>Amounts are whole shillings for UGX, or cents for USD/EUR. Recorded as draft until a senior officer approves. Attach a receipt and tap “Auto-fill” to read it automatically.</p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {[["", "All"], ["draft", "Waiting for approval"], ["approved", "Approved"], ["void", "Void"]].map(([v, l]) => (
          <button key={v} onClick={() => setStatus(v)} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={status === v ? { background: "var(--o-inverse)", color: "#fff" } : { background: "var(--o-surface)", color: "var(--o-muted)", border: "1px solid rgba(0,0,0,0.06)" }}>
            {l}{v === "draft" && waiting > 0 && <span className="ml-1.5 inline-flex min-w-5 justify-center rounded-full px-1.5 text-[11px] tabular-nums" style={{ background: "var(--o-danger)", color: "var(--o-surface)" }}>{waiting}</span>}
          </button>
        ))}
      </div>

      {loading ? <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>
      : list.length === 0 ? <Empty label="No transactions in this view." /> : (
        <div className="space-y-2">
          {list.map((t) => {
            const sc = TX_STATUS[t.status] ?? TX_STATUS.draft;
            const out = t.type === "expense" || t.type === "transfer";
            return (
              <div key={t.id} className="bg-white rounded-[14px] border border-black/[0.05] p-3.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{t.type === "transfer" ? `${t.account} → ${t.to_account}` : t.category ?? t.type}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: sc.bg, color: sc.fg }}>{t.status}</span>
                    {t.sector && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>{t.sector}</span>}
                  </div>
                  <p className="text-xs truncate" style={{ color: "var(--o-faint)" }}>{t.account}{t.type !== "transfer" ? "" : ""} · {new Date(t.occurred_on).toLocaleDateString("en-GB")}{t.description ? ` · ${t.description}` : ""}</p>
                </div>
                <span className="tabular-nums font-semibold text-sm shrink-0" style={{ color: out ? "var(--o-danger)" : "var(--o-success)" }}>{out ? "−" : "+"}{money(t.currency, t.amount)}</span>
                {t.has_receipt && <button onClick={() => downloadFile(`/admin/accounting/transactions/${t.id}/receipt`, `receipt-${t.id}`)} className="p-1.5 rounded-lg shrink-0" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}><Download className="w-3.5 h-3.5" /></button>}
                {canApprove && t.status === "draft" && (
                  <span className="flex items-center gap-1 shrink-0">
                    <button onClick={() => act(t.id, "approve")} className="p-1.5 rounded-lg" style={{ background: "rgba(34,197,94,0.12)", color: "var(--o-success)" }} title="Approve"><Check className="w-4 h-4" /></button>
                    <button onClick={() => act(t.id, "void")} className="p-1.5 rounded-lg" style={{ background: "rgba(192,57,43,0.08)", color: "var(--o-danger)" }} title="Void"><X className="w-4 h-4" /></button>
                  </span>
                )}
                {canApprove && t.status === "approved" && <button onClick={() => act(t.id, "void")} className="text-[11px] font-semibold px-2 py-1 rounded-full shrink-0" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>Void</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Accounts ─────────────────────────────────────────────────────────── */

function Accounts({ canApprove }: { canApprove: boolean }) {
  const [list, setList] = useState<Acct[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", type: "bank", currency: "UGX", opening_balance: "" });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try { const r = await apiAdmin<{ data: Acct[] }>("/admin/accounting/accounts"); setList(r.data); } catch { /* */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!form.name.trim()) { setMsg("Name is required."); return; }
    setMsg("");
    try { await apiAdmin("/admin/accounting/accounts", { method: "POST", body: JSON.stringify({ ...form, opening_balance: Number(form.opening_balance) || 0 }) }); setForm({ name: "", type: "bank", currency: "UGX", opening_balance: "" }); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  if (loading) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  return (
    <div>
      <div className="space-y-2 mb-5">
        {list.map((a) => (
          <div key={a.id} className="bg-white rounded-[14px] border border-black/[0.05] p-4 flex items-center gap-3">
            <Landmark className="w-4 h-4 shrink-0" style={{ color: "var(--o-accent)" }} />
            <div className="flex-1 min-w-0"><p className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{a.name}</p><p className="text-xs" style={{ color: "var(--o-faint)" }}>{a.type.replace("_", " ")} · {a.currency}</p></div>
            <span className="tabular-nums font-semibold text-sm" style={{ color: "var(--o-text)" }}>{money(a.currency, a.balance)}</span>
          </div>
        ))}
        {list.length === 0 && <Empty label="No accounts yet." />}
      </div>
      {canApprove ? (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-5">
          <p className="text-sm font-bold uppercase tracking-wide mb-3" style={{ color: "var(--o-text)" }}>Add account</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Stanbic UGX" className={cls} style={st} />
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={cls} style={st}><option value="bank">Bank</option><option value="cash">Cash</option><option value="mobile_money">Mobile money</option></select>
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={cls} style={st}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input type="number" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} placeholder="Opening balance" className={cls} style={st} />
          </div>
          {msg && <p className="text-sm mt-2" style={{ color: "var(--o-danger)" }}>{msg}</p>}
          <button onClick={add} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full mt-3" style={{ background: "var(--o-inverse)", color: "#fff" }}><Plus className="w-4 h-4" />Add</button>
        </div>
      ) : <p className="text-xs" style={{ color: "var(--o-faint)" }}>Only a senior finance officer can add or edit accounts.</p>}
    </div>
  );
}

/* ── Bills (payables) ─────────────────────────────────────────────────── */

type Bill = { id: number; vendor: string; category: string | null; sector: string | null; currency: string; amount: number; due_date: string | null; status: string; description: string | null };

function Bills({ canApprove }: { canApprove: boolean }) {
  const [list, setList] = useState<Bill[]>([]);
  const [suppliers, setSuppliers] = useState<{ id: number; company_name: string }[]>([]);
  const [cats, setCats] = useState<{ id: number; name: string }[]>([]);
  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ supplier_id: "", vendor_name: "", finance_category_id: "", sector: "", currency: "UGX", amount: "", due_date: "", description: "" });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, ac] = await Promise.all([
        apiAdmin<{ data: Bill[]; suppliers: { id: number; company_name: string }[]; categories: { id: number; name: string }[] }>("/admin/accounting/bills"),
        apiAdmin<{ data: Acct[] }>("/admin/accounting/accounts"),
      ]);
      setList(b.data); setSuppliers(b.suppliers); setCats(b.categories); setAccounts(ac.data);
    } catch { /* */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!form.amount || (!form.supplier_id && !form.vendor_name.trim())) { setMsg("Pick a supplier or enter a vendor, plus an amount."); return; }
    setMsg("");
    try { await apiAdmin("/admin/accounting/bills", { method: "POST", body: JSON.stringify({ ...form, amount: Number(form.amount) }) }); setForm({ ...form, vendor_name: "", amount: "", due_date: "", description: "" }); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  const pay = async (b: Bill) => {
    const acct = accounts.find((a) => a.currency === b.currency);
    if (!acct) { setMsg(`No ${b.currency} account to pay from — add one under Accounts.`); return; }
    try { await apiAdmin(`/admin/accounting/bills/${b.id}/pay`, { method: "POST", body: JSON.stringify({ finance_account_id: acct.id }) }); setMsg("Payment recorded as a draft transaction — a senior officer approves it to mark the bill paid."); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  if (loading) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  return (
    <div>
      <div className="bg-white rounded-[20px] border border-black/[0.06] p-5 mb-5">
        <p className="text-sm font-bold uppercase tracking-wide mb-3" style={{ color: "var(--o-text)" }}>Add a bill (money we owe)</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className={cls} style={st}><option value="">Supplier…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}</select>
          <input value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} placeholder="…or vendor name" className={cls} style={st} />
          <select value={form.finance_category_id} onChange={(e) => setForm({ ...form, finance_category_id: e.target.value })} className={cls} style={st}><option value="">Category…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={cls} style={st}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount" className={cls} style={st} />
          <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className={cls} style={st} />
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" className={`${cls} sm:col-span-2`} style={st} />
        </div>
        {msg && <p className="text-sm mt-2" style={{ color: /recorded/.test(msg) ? "var(--o-success)" : "var(--o-danger)" }}>{msg}</p>}
        <button onClick={add} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full mt-3" style={{ background: "var(--o-inverse)", color: "#fff" }}><Plus className="w-4 h-4" />Add bill</button>
      </div>

      {list.length === 0 ? <Empty label="No bills recorded." /> : (
        <div className="space-y-2">
          {list.map((b) => (
            <div key={b.id} className="bg-white rounded-[14px] border border-black/[0.05] p-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{b.vendor}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={b.status === "paid" ? { background: "rgba(34,197,94,0.12)", color: "var(--o-success)" } : b.status === "void" ? { background: "rgba(0,0,0,0.06)", color: "var(--o-faint)" } : { background: "rgba(192,57,43,0.1)", color: "var(--o-danger)" }}>{b.status}</span>
                </div>
                <p className="text-xs" style={{ color: "var(--o-faint)" }}>{b.category ?? "—"}{b.due_date ? ` · due ${new Date(b.due_date).toLocaleDateString("en-GB")}` : ""}{b.description ? ` · ${b.description}` : ""}</p>
              </div>
              <span className="tabular-nums font-semibold text-sm shrink-0" style={{ color: "var(--o-text)" }}>{money(b.currency, b.amount)}</span>
              {b.status === "unpaid" && <button onClick={() => pay(b)} className="text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0" style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>Pay</button>}
              {canApprove && b.status === "unpaid" && <button onClick={async () => { await apiAdmin(`/admin/accounting/bills/${b.id}/void`, { method: "POST" }); load(); }} className="text-[11px] font-semibold px-2 py-1 rounded-full shrink-0" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>Void</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Budgets ──────────────────────────────────────────────────────────── */

type BudgetRow = { id: number; category: string | null; category_id: number; currency: string; budget: number; actual: number; remaining: number; over: boolean };

function Budgets({ canApprove }: { canApprove: boolean }) {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<BudgetRow[]>([]);
  const [cats, setCats] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ finance_category_id: "", currency: "UGX", amount: "" });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await apiAdmin<{ data: BudgetRow[]; categories: { id: number; name: string }[] }>(`/admin/accounting/budgets?period=${period}`); setRows(r.data); setCats(r.categories); }
    catch { /* */ } finally { setLoading(false); }
  }, [period]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.finance_category_id || !form.amount) { setMsg("Category and amount are required."); return; }
    setMsg("");
    try { await apiAdmin("/admin/accounting/budgets", { method: "PUT", body: JSON.stringify({ ...form, period, amount: Number(form.amount) }) }); setForm({ ...form, amount: "" }); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <span className="text-xs" style={{ color: "var(--o-faint)" }}>Month:</span>
        <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="text-sm rounded-xl px-3 py-1.5 border" style={st} />
      </div>
      {loading ? <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div> : (
        <div className="space-y-2 mb-5">
          {rows.length === 0 && <Empty label="No budgets set for this month." />}
          {rows.map((b) => (
            <div key={b.id} className="bg-white rounded-[14px] border border-black/[0.05] p-4">
              <div className="flex items-center justify-between mb-2"><span className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{b.category}</span><span className="text-xs" style={{ color: b.over ? "var(--o-danger)" : "var(--o-success)" }}>{money(b.currency, b.actual)} of {money(b.currency, b.budget)}{b.over ? " · over" : ""}</span></div>
              <div className="h-2 rounded-full" style={{ background: "var(--o-surface-2)" }}><div className="h-2 rounded-full" style={{ width: `${Math.min(100, b.budget ? (b.actual / b.budget) * 100 : 0)}%`, background: b.over ? "var(--o-danger)" : "#C5B27A" }} /></div>
            </div>
          ))}
        </div>
      )}
      {canApprove ? (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-5">
          <p className="text-sm font-bold uppercase tracking-wide mb-3" style={{ color: "var(--o-text)" }}>Set a budget</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <select value={form.finance_category_id} onChange={(e) => setForm({ ...form, finance_category_id: e.target.value })} className={cls} style={st}><option value="">Category…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={cls} style={st}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Monthly cap" className={cls} style={st} />
          </div>
          {msg && <p className="text-sm mt-2" style={{ color: "var(--o-danger)" }}>{msg}</p>}
          <button onClick={save} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full mt-3" style={{ background: "var(--o-inverse)", color: "#fff" }}><Plus className="w-4 h-4" />Save budget</button>
        </div>
      ) : <p className="text-xs" style={{ color: "var(--o-faint)" }}>Only a senior finance officer can set budgets.</p>}
    </div>
  );
}

function Panel({ icon: Icon, title, children }: { icon: typeof Wallet; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-[20px] border border-black/[0.06] p-6">
      <div className="flex items-center gap-2 mb-4"><Icon className="w-4 h-4" style={{ color: "var(--o-accent)" }} /><h3 className="text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: "var(--o-faint)" }}>{title}</h3></div>
      {children}
    </div>
  );
}

/* ── Invoices (accounts receivable) ───────────────────────────────────── */

type Inv = { id: number; number: string; customer_name: string; customer_email: string | null; currency: string; total: number; amount_paid: number; balance: number; status: string; is_overdue: boolean; due_date: string | null; business: string | null; kind: string };
type Line = { description: string; quantity: number; unit_price: number; vat_rate: number };

const INV_STATUS: Record<string, { bg: string; fg: string }> = {
  draft: { bg: "rgba(0,0,0,0.06)", fg: "var(--o-muted)" }, sent: { bg: "rgba(59,130,246,0.12)", fg: "var(--o-info)" },
  partial: { bg: "rgba(197,178,122,0.16)", fg: "var(--o-accent-text)" }, paid: { bg: "rgba(34,197,94,0.12)", fg: "var(--o-success)" }, void: { bg: "rgba(0,0,0,0.06)", fg: "var(--o-faint)" },
};

function Invoices({ canApprove }: { canApprove: boolean }) {
  const [list, setList] = useState<Inv[]>([]);
  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [defaultVat, setDefaultVat] = useState(0);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState("");
  const blank = { customer_name: "", customer_email: "", customer_address: "", currency: "UGX", sector: "", issue_date: new Date().toISOString().slice(0, 10), due_date: "", notes: "", discount_percent: "" };
  const [form, setForm] = useState(blank);
  const [lines, setLines] = useState<Line[]>([{ description: "", quantity: 1, unit_price: 0, vat_rate: 0 }]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(); if (status) params.set("status", status);
      const [inv, ac] = await Promise.all([
        apiAdmin<{ data: Inv[]; default_vat: number }>(`/admin/accounting/invoices?${params}`),
        apiAdmin<{ data: Acct[] }>("/admin/accounting/accounts"),
      ]);
      setList(inv.data); setDefaultVat(inv.default_vat); setAccounts(ac.data);
    } catch { setList([]); } finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  // A discount comes off each line before VAT (same rounding as the server).
  const gross = lines.reduce((n, l) => n + l.quantity * l.unit_price, 0);
  const net = (l: Line) => l.quantity * l.unit_price - discountOff(l.quantity * l.unit_price, form.discount_percent);
  const sub = lines.reduce((n, l) => n + net(l), 0);
  const discount = gross - sub;
  const vat = lines.reduce((n, l) => n + Math.round((net(l) * l.vat_rate) / 100), 0);

  const create = async () => {
    if (!form.customer_name.trim() || !lines.some((l) => l.description.trim())) { setMsg("Customer name and at least one line are required."); return; }
    setMsg("");
    try {
      await apiAdmin("/admin/accounting/invoices", { method: "POST", body: JSON.stringify({ ...form, due_date: form.due_date || null, discount_percent: form.discount_percent.trim() ? Number(form.discount_percent) : null, items: lines.filter((l) => l.description.trim()) }) });
      setForm(blank); setLines([{ description: "", quantity: 1, unit_price: 0, vat_rate: 0 }]); setCreating(false); load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };

  // "Send" opens the who-gets-it window rather than emailing the customer outright.
  const [sending, setSending] = useState<Inv | null>(null);
  const send = (i: Inv) => { setMsg(""); setSending(i); };
  // Record payment asks how much, when and how it was paid (part payments
  // welcome); approval then settles the invoice and issues the receipt.
  const [paying, setPaying] = useState<Inv | null>(null);
  const pay = (i: Inv) => {
    if (!accounts.some((a) => a.currency === i.currency)) { setMsg(`No ${i.currency} account to receive into — add one under Accounts.`); return; }
    setMsg(""); setPaying(i);
  };
  const [openReceipts, setOpenReceipts] = useState<number | null>(null);
  const voidInv = async (i: Inv) => { if (!confirm(`Void invoice ${i.number}?`)) return; try { await apiAdmin(`/admin/accounting/invoices/${i.id}/void`, { method: "POST" }); load(); } catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); } };

  if (loading) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {[["", "All"], ["sent", "Sent"], ["partial", "Partial"], ["paid", "Paid"], ["overdue", "Overdue"], ["draft", "Draft"]].map(([v, l]) => (
          <button key={v} onClick={() => setStatus(v)} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={status === v ? { background: "var(--o-inverse)", color: "#fff" } : { background: "var(--o-surface)", color: "var(--o-muted)", border: "1px solid rgba(0,0,0,0.06)" }}>{l}</button>
        ))}
        {/* Coffee and FET invoices use the Finance team's branded templates (full editor
            with live preview); "General" keeps the quick form for other business lines. */}
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <Link href="/admin/invoices/new?business=coffee" className="c-btn c-btn-primary"><Plus className="w-4 h-4" />Coffee invoice</Link>
          <Link href="/admin/invoices/new?business=fet" className="c-btn c-btn-primary"><Plus className="w-4 h-4" />FET invoice</Link>
          <button onClick={() => { setCreating((c) => !c); setForm((f) => ({ ...f })); setLines((ls) => ls.map((l) => ({ ...l, vat_rate: l.vat_rate || defaultVat })) ); }} className="c-btn"><Plus className="w-4 h-4" />General invoice</button>
        </span>
      </div>

      {creating && (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-5 mb-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
            <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Customer name" className={`${cls} sm:col-span-2`} style={st} />
            <input value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} placeholder="Customer email" className={`${cls} sm:col-span-2`} style={st} />
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={cls} style={st}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className={cls} style={st}><option value="">Sector…</option>{["FET", "SEAL", "COFFEE", "LOGISTICS", "WEB", "GENERAL"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
            <label className="text-xs flex items-center gap-1" style={{ color: "var(--o-faint)" }}>Issue<input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="text-sm rounded-lg px-2 py-1.5 border ml-1 w-full" style={st} /></label>
            <label className="text-xs flex items-center gap-1" style={{ color: "var(--o-faint)" }}>Due<input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="text-sm rounded-lg px-2 py-1.5 border ml-1 w-full" style={st} /></label>
            <label className="text-xs flex items-center gap-1" style={{ color: "var(--o-faint)" }}>Discount %<input type="number" inputMode="decimal" min={0} max={100} step="0.01" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} placeholder="0" title="Discount for this customer, off the prices before VAT" className="text-sm rounded-lg px-2 py-1.5 border ml-1 w-full" style={st} /></label>
          </div>
          {/* Line items */}
          <div className="space-y-2 mb-3">
            {lines.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} placeholder="Description" className={`${cls} flex-1`} style={st} />
                <input type="number" min={1} value={l.quantity} onChange={(e) => setLine(i, { quantity: Number(e.target.value) })} className="text-sm rounded-xl px-2 py-2 border w-16" style={st} title="Qty" />
                <input type="number" min={0} value={l.unit_price} onChange={(e) => setLine(i, { unit_price: Number(e.target.value) })} placeholder="Unit" className="text-sm rounded-xl px-2 py-2 border w-28" style={st} title="Unit price" />
                <input type="number" min={0} max={100} value={l.vat_rate} onChange={(e) => setLine(i, { vat_rate: Number(e.target.value) })} className="text-sm rounded-xl px-2 py-2 border w-16" style={st} title="VAT %" />
                {lines.length > 1 && <button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="p-2 rounded-lg shrink-0" style={{ background: "rgba(192,57,43,0.08)", color: "var(--o-danger)" }}><X className="w-4 h-4" /></button>}
              </div>
            ))}
            <button onClick={() => setLines((ls) => [...ls, { description: "", quantity: 1, unit_price: 0, vat_rate: defaultVat }])} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: "var(--o-surface-2)", color: "var(--o-text-2)" }}><Plus className="w-3.5 h-3.5" />Add line</button>
          </div>
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes (optional)" className={cls} style={st} />
          <div className="flex items-center justify-between mt-3">
            <span className="text-sm" style={{ color: "var(--o-muted)" }}>{discount > 0 && <>Discount {form.discount_percent}% −{money(form.currency, discount)} · </>}Subtotal {money(form.currency, sub)} · VAT {money(form.currency, vat)} · <strong style={{ color: "var(--o-text)" }}>Total {money(form.currency, sub + vat)}</strong></span>
            <button onClick={create} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full" style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}><FileText className="w-4 h-4" />Create draft</button>
          </div>
        </div>
      )}

      {sending && (
        <SendDocumentDialog
          endpoint={`/admin/accounting/invoices/${sending.id}/send`}
          docLabel="Invoice"
          docNumber={sending.number}
          customer={{ name: sending.customer_name, email: sending.customer_email ?? "" }}
          onClose={() => setSending(null)}
          onSent={(_, summary) => { setSending(null); setMsg(summary); load(); }}
        />
      )}
      {paying && (
        <RecordPaymentDialog
          invoice={paying}
          accounts={accounts}
          onClose={() => setPaying(null)}
          onDone={(m) => { setPaying(null); setMsg(m); load(); }}
        />
      )}
      {msg && <p className="text-sm mb-3" style={{ color: /sent|emailed|recorded/.test(msg) ? "var(--o-success)" : "var(--o-danger)" }}>{msg}</p>}

      {list.length === 0 ? <Empty label="No invoices in this view." /> : (
        <div className="space-y-2">
          {list.map((i) => {
            const sc = INV_STATUS[i.status] ?? INV_STATUS.draft;
            return (
              <div key={i.id}>
              <div className="bg-white rounded-[14px] border border-black/[0.05] p-4 flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {i.business
                      ? <Link href={`/admin/invoices/${i.id}`} className="text-sm font-semibold hover:underline" style={{ color: "var(--o-text)" }}>{i.number}</Link>
                      : <span className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{i.number}</span>}
                    {i.business && <span className="text-[11px] text-ink-muted">{i.business === "coffee" ? "Coffee" : "FET"}{i.kind !== "standard" ? ` · ${i.kind}` : ""}</span>}
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: sc.bg, color: sc.fg }}>{i.status}</span>
                    {i.is_overdue && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: "rgba(192,57,43,0.1)", color: "var(--o-danger)" }}>overdue</span>}
                  </div>
                  <p className="text-xs" style={{ color: "var(--o-faint)" }}>{i.customer_name} · {money(i.currency, i.total)}{i.balance > 0 && i.balance < i.total ? ` · ${money(i.currency, i.balance)} due` : ""}{i.due_date ? ` · due ${new Date(i.due_date).toLocaleDateString("en-GB")}` : ""}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => downloadFile(`/admin/accounting/invoices/${i.id}/pdf`, `${i.number}.pdf`)} className="p-1.5 rounded-lg" style={{ background: "var(--o-surface-2)", color: "var(--o-text-2)" }} title="PDF"><Download className="w-4 h-4" /></button>
                  {i.status !== "void" && i.status !== "paid" && <button onClick={() => send(i)} className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: "rgba(59,130,246,0.12)", color: "var(--o-info)" }}><Send className="w-3.5 h-3.5" />Send…</button>}
                  {(i.status === "sent" || i.status === "partial") && i.kind !== "proforma" && <button onClick={() => pay(i)} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>Record payment</button>}
                  {i.amount_paid > 0 && <button onClick={() => setOpenReceipts(openReceipts === i.id ? null : i.id)} aria-expanded={openReceipts === i.id} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: "rgba(22,163,74,0.1)", color: "var(--o-success)" }}>Receipts</button>}
                  {canApprove && i.status !== "void" && i.status !== "paid" && <button onClick={() => voidInv(i)} className="text-[11px] font-semibold px-2 py-1 rounded-full" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>Void</button>}
                </div>
              </div>
              {openReceipts === i.id && <div className="pl-4 pr-1 pb-2"><InvoiceReceipts invoiceId={i.id} /></div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Recurring entries ────────────────────────────────────────────────── */

type Rec = { id: number; type: string; account: string | null; category: string | null; sector: string | null; currency: string; amount: number; vat_rate: number; description: string | null; day_of_month: number; is_active: boolean; last_run_period: string | null };

function Recurring({ canApprove }: { canApprove: boolean }) {
  const [list, setList] = useState<Rec[]>([]);
  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ type: "expense", finance_account_id: "", finance_category_id: "", sector: "", amount: "", vat_rate: "", description: "", day_of_month: "1" });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const [r, ac, ca] = await Promise.all([
        apiAdmin<{ data: Rec[] }>("/admin/accounting/recurring"),
        apiAdmin<{ data: Acct[] }>("/admin/accounting/accounts"),
        apiAdmin<{ data: Cat[] }>("/admin/accounting/categories"),
      ]);
      setList(r.data); setAccounts(ac.data); setCats(ca.data);
    } catch { /* */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!form.finance_account_id || !form.amount) { setMsg("Account and amount are required."); return; }
    setMsg("");
    try { await apiAdmin("/admin/accounting/recurring", { method: "POST", body: JSON.stringify({ ...form, amount: Number(form.amount), vat_rate: Number(form.vat_rate) || 0, day_of_month: Number(form.day_of_month) }) }); setForm({ ...form, amount: "", description: "" }); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); }
  };
  const toggle = async (r: Rec) => { try { await apiAdmin(`/admin/accounting/recurring/${r.id}`, { method: "PATCH", body: JSON.stringify({ is_active: !r.is_active }) }); load(); } catch { /* */ } };
  const del = async (id: number) => { if (!confirm("Delete this recurring entry?")) return; try { await apiAdmin(`/admin/accounting/recurring/${id}`, { method: "DELETE" }); load(); } catch { /* */ } };

  if (loading) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  return (
    <div>
      <p className="text-xs mb-4" style={{ color: "var(--o-faint)" }}>Recurring entries auto-create a draft transaction each month (on/after the chosen day) for a senior officer to approve — rent, salaries, subscriptions.</p>
      <div className="space-y-2 mb-5">
        {list.length === 0 && <Empty label="No recurring entries yet." />}
        {list.map((r) => (
          <div key={r.id} className="bg-white rounded-[14px] border border-black/[0.05] p-4 flex items-center gap-3">
            <Repeat className="w-4 h-4 shrink-0" style={{ color: "var(--o-accent)" }} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>{r.description || (r.category ?? r.type)}</p>
              <p className="text-xs" style={{ color: "var(--o-faint)" }}>{r.type === "income" ? "In" : "Out"} · {r.account} · day {r.day_of_month} · {money(r.currency, r.amount)}{r.vat_rate ? ` · VAT ${r.vat_rate}%` : ""}</p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={r.is_active ? { background: "rgba(34,197,94,0.12)", color: "var(--o-success)" } : { background: "rgba(0,0,0,0.06)", color: "var(--o-faint)" }}>{r.is_active ? "active" : "paused"}</span>
            {canApprove && <button onClick={() => toggle(r)} className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>{r.is_active ? "Pause" : "Resume"}</button>}
            {canApprove && <button onClick={() => del(r.id)} className="p-1.5 rounded-lg" style={{ background: "rgba(192,57,43,0.08)", color: "var(--o-danger)" }}><Trash2 className="w-4 h-4" /></button>}
          </div>
        ))}
      </div>

      {canApprove ? (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-5">
          <p className="text-sm font-bold uppercase tracking-wide mb-3" style={{ color: "var(--o-text)" }}>Add recurring entry</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={cls} style={st}><option value="expense">Money out</option><option value="income">Money in</option></select>
            <select value={form.finance_account_id} onChange={(e) => setForm({ ...form, finance_account_id: e.target.value })} className={cls} style={st}><option value="">Account…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select>
            <select value={form.finance_category_id} onChange={(e) => setForm({ ...form, finance_category_id: e.target.value })} className={cls} style={st}><option value="">Category…</option>{cats.filter((c) => c.kind === (form.type === "income" ? "income" : "expense")).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount" className={cls} style={st} />
            <input type="number" min={0} max={100} value={form.vat_rate} onChange={(e) => setForm({ ...form, vat_rate: e.target.value })} placeholder="VAT %" className={cls} style={st} />
            <input type="number" min={1} max={28} value={form.day_of_month} onChange={(e) => setForm({ ...form, day_of_month: e.target.value })} placeholder="Day of month" className={cls} style={st} />
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (e.g. Office rent)" className={`${cls} sm:col-span-2`} style={st} />
          </div>
          {msg && <p className="text-sm mt-2" style={{ color: "var(--o-danger)" }}>{msg}</p>}
          <button onClick={add} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full mt-3" style={{ background: "var(--o-inverse)", color: "#fff" }}><Plus className="w-4 h-4" />Add recurring</button>
        </div>
      ) : <p className="text-xs" style={{ color: "var(--o-faint)" }}>Only a senior finance officer can set up recurring entries.</p>}
    </div>
  );
}
