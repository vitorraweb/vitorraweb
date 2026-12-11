"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, Check } from "lucide-react";
import { apiAdmin } from "@/lib/auth";
import { TeamsSettings } from "@/components/admin/TeamsSettings";
import { PhoneLineSettings } from "@/components/admin/PhoneLineSettings";
import { FrontDeskSettings } from "@/components/admin/FrontDeskSettings";
import { PageHeader } from "@/components/admin/admin-ui";

type Settings = {
  vat_enabled: boolean; vat_rate: number; vat_notice: string;
  exchange_rate_mode: "live" | "manual"; exchange_rate_manual: number;
  shipping_kampala_ugx: number; shipping_national_ugx: number; shipping_international_note: string;
  notify_email: string; notify_whatsapp: string;
  staff_session_lifetime_hours: number;
  exec_report_to: string; exec_report_cc: string;
  blog_review_to: string;
  company_tin: string; bank_name: string; bank_account_name: string; bank_branch: string; bank_swift: string;
  bank_account_ugx: string; bank_account_usd: string; bank_account_eur: string;
};

const inputCls = "w-full text-sm rounded-xl px-3.5 py-2.5 border outline-none";
const inputStyle = { borderColor: "rgba(0,0,0,0.12)", background: "var(--o-surface)", color: "var(--o-text)" } as const;

export default function SettingsPage() {
  const [form, setForm] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiAdmin<{ data: Settings }>("/admin/settings")
      .then((res) => setForm(res.data))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setSaved(false);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true); setError(""); setSaved(false);
    try {
      await apiAdmin("/admin/settings", { method: "PUT", body: JSON.stringify(form) });
      setSaved(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Save failed"); }
    finally { setSaving(false); }
  };

  if (error && !form) return <p className="text-sm" style={{ color: "var(--o-danger)" }}>{error}</p>;
  if (!form) return <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>;

  return (
    <div className="max-w-2xl">
      <PageHeader title="System Settings" subtitle="Operate tax, currency, shipping, and notifications without code changes." />

      <div className="space-y-5">
        {/* Tax */}
        <Section title="Tax — Uganda VAT" note="Dormant until VAT registration completes. Applies to checkout when switched on.">
          <Toggle label="Charge VAT at checkout" value={form.vat_enabled} onChange={(v) => set("vat_enabled", v)} />
          <Row label="VAT rate (%)">
            <input type="number" min={0} max={100} value={form.vat_rate} onChange={(e) => set("vat_rate", Number(e.target.value))} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Notice shown while unregistered">
            <input value={form.vat_notice} onChange={(e) => set("vat_notice", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Currency */}
        <Section title="Currency & exchange rate" note="Manual overrides the live USD→UGX rate everywhere it's shown.">
          <Row label="Rate source">
            <select value={form.exchange_rate_mode} onChange={(e) => set("exchange_rate_mode", e.target.value as Settings["exchange_rate_mode"])} className={inputCls} style={inputStyle}>
              <option value="live">Live (exchange-rate API)</option>
              <option value="manual">Manual override</option>
            </select>
          </Row>
          <Row label="Manual rate — UGX per 1 USD" hint={form.exchange_rate_mode === "manual" ? "Active now." : "Used when source is set to Manual."}>
            <input type="number" min={1} value={form.exchange_rate_manual} onChange={(e) => set("exchange_rate_manual", Number(e.target.value))} className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Shipping */}
        <Section title="Shipping (coffee)" note="Used at coffee checkout when the shop goes live.">
          <Row label="Kampala delivery (UGX)">
            <input type="number" min={0} value={form.shipping_kampala_ugx} onChange={(e) => set("shipping_kampala_ugx", Number(e.target.value))} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Uganda national (UGX)">
            <input type="number" min={0} value={form.shipping_national_ugx} onChange={(e) => set("shipping_national_ugx", Number(e.target.value))} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="International note">
            <input value={form.shipping_international_note} onChange={(e) => set("shipping_international_note", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Notifications */}
        <Section title="Notifications" note="Where team alerts are sent.">
          <Row label="Team email">
            <input type="email" value={form.notify_email} onChange={(e) => set("notify_email", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="WhatsApp number" hint="For future order/enquiry alerts.">
            <input value={form.notify_whatsapp} onChange={(e) => set("notify_whatsapp", e.target.value)} placeholder="+256…" className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Executive report */}
        <Section title="Executive report" note="Where the automatic CEO business summary is emailed (monthly + weekly).">
          <Row label="Send to (CEO)" hint="Falls back to the team email above if left blank.">
            <input type="email" value={form.exec_report_to} onChange={(e) => set("exec_report_to", e.target.value)} placeholder="solomon@vitorra.org" className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Copy to (CC)" hint="Comma-separated — e.g. Ops &amp; Finance.">
            <input value={form.exec_report_cc} onChange={(e) => set("exec_report_cc", e.target.value)} placeholder="ops@vitorra.org, finance@vitorra.org" className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Blog autopilot */}
        <Section title="Blog drafts" note="Who checks a blog draft when the writer presses Send for review. They get a link to read it and publish it with one click.">
          <Row label="Reviewers" hint="Comma-separated. Marketing's shared inbox, support@vitorra.org, is used if left blank.">
            <input value={form.blog_review_to ?? ""} onChange={(e) => set("blog_review_to", e.target.value)} placeholder="support@vitorra.org" className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Quotations & invoices */}
        <Section title="Quotations & invoices" note="Printed on the branded Coffee and FET invoices. An invoice shows the bank block only when the bank name and the account for its currency are filled in.">
          <Row label="Company TIN">
            <input value={form.company_tin ?? ""} onChange={(e) => set("company_tin", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Bank name">
            <input value={form.bank_name ?? ""} onChange={(e) => set("bank_name", e.target.value)} placeholder="Stanbic Bank Uganda Limited" className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Account name">
            <input value={form.bank_account_name ?? ""} onChange={(e) => set("bank_account_name", e.target.value)} placeholder="Vitorra Holdings Ltd" className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Branch">
            <input value={form.bank_branch ?? ""} onChange={(e) => set("bank_branch", e.target.value)} placeholder="Forest Mall" className={inputCls} style={inputStyle} />
          </Row>
          <Row label="SWIFT code" hint="Printed for international (USD / EUR) payers.">
            <input value={form.bank_swift ?? ""} onChange={(e) => set("bank_swift", e.target.value)} placeholder="SBICUGKX" className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Account number (UGX)">
            <input value={form.bank_account_ugx ?? ""} onChange={(e) => set("bank_account_ugx", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Account number (USD)">
            <input value={form.bank_account_usd ?? ""} onChange={(e) => set("bank_account_usd", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
          <Row label="Account number (EUR)">
            <input value={form.bank_account_eur ?? ""} onChange={(e) => set("bank_account_eur", e.target.value)} className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {/* Security */}
        <Section title="Security" note="Protects the admin panel if a staff laptop or browser is left unattended.">
          <Row label="Staff sign-in lasts (hours)" hint="Staff are signed out automatically after this many hours and must log in again. Lower is safer (1–168). Applies on next login.">
            <input type="number" min={1} max={168} value={form.staff_session_lifetime_hours} onChange={(e) => set("staff_session_lifetime_hours", Number(e.target.value))} className={inputCls} style={inputStyle} />
          </Row>
        </Section>

        {error && <p className="text-sm" style={{ color: "var(--o-danger)" }}>{error}</p>}

        <div className="flex items-center gap-3 pt-2">
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold" style={{ background: "var(--o-accent)", color: "var(--o-on-accent)", opacity: saving ? 0.7 : 1 }}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Save settings
          </button>
          {saved && <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--o-success)" }}><Check className="w-4 h-4" />Saved</span>}
        </div>

        <FrontDeskSettings />
        <PhoneLineSettings />
        <TeamsSettings />
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-[20px] border border-black/[0.05] p-6">
      <h2 className="text-sm font-bold uppercase tracking-wide mb-1" style={{ color: "var(--o-text)" }}>{title}</h2>
      {note && <p className="text-xs mb-4" style={{ color: "var(--o-faint)" }}>{note}</p>}
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-1 sm:grid-cols-[0.9fr_1.1fr] sm:items-center gap-2 sm:gap-4">
      <span>
        <span className="block text-sm font-medium" style={{ color: "var(--o-text)" }}>{label}</span>
        {hint && <span className="block text-xs" style={{ color: "var(--o-faint)" }}>{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium" style={{ color: "var(--o-text)" }}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className="relative w-11 h-6 rounded-full transition-colors shrink-0"
        style={{ background: value ? "#C5B27A" : "#D8D8D8" }}
      >
        <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: value ? "translateX(20px)" : "translateX(0)" }} />
      </button>
    </div>
  );
}
