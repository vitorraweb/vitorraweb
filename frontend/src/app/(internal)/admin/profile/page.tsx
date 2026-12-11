"use client";

import { useState, useEffect } from "react";
import { Loader2, Check, ShieldCheck, Eye, EyeOff, Clock } from "lucide-react";
import { auth, apiAdmin } from "@/lib/auth";
import type { AdminUser } from "@/lib/auth";
import { PageHeader } from "@/components/admin/admin-ui";
import { TwoFactorPanel } from "@/components/TwoFactorPanel";
import { SessionsPanel } from "@/components/SessionsPanel";
import { AlertsPanel } from "@/components/admin/AlertsPanel";
import { PhoneAppPanel } from "@/components/admin/PhoneAppPanel";
import { EmailSignaturePanel } from "@/components/EmailSignaturePanel";
import { ContactDetailsPanel } from "@/components/people/ContactDetailsPanel";

export default function AdminProfilePage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [expiry, setExpiry] = useState<string | null>(null);

  const [current, setCurrent]   = useState("");
  const [next, setNext]         = useState("");
  const [confirm, setConfirm]   = useState("");
  const [show, setShow]         = useState(false);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    setUser(auth.getUser());
    setExpiry(auth.getExpiry());
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSaved(false);
    if (next.length < 8) { setError("Your new password must be at least 8 characters."); return; }
    if (next !== confirm) { setError("The new password and confirmation don't match."); return; }
    if (next === current) { setError("Your new password must be different from the current one."); return; }
    setSaving(true);
    try {
      await apiAdmin("/auth/password", {
        method: "POST",
        body: JSON.stringify({ current_password: current, password: next, password_confirmation: confirm }),
      });
      setSaved(true);
      setCurrent(""); setNext(""); setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change your password.");
    } finally {
      setSaving(false);
    }
  };

  const expiryLabel = expiry
    ? new Date(expiry).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className="max-w-2xl pb-16">
      <PageHeader title="Profile & security" subtitle="Your account details and password." />

      {/* Identity */}
      {user && (
        <div className="bg-white rounded-[20px] border border-black/[0.06] p-6 mb-5">
          <div className="flex items-center gap-4">
            <span className="flex items-center justify-center w-12 h-12 rounded-full text-sm font-bold shrink-0" style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-base truncate" style={{ color: "var(--o-text)" }}>{user.name}</p>
              <p className="text-sm truncate" style={{ color: "var(--o-faint)" }}>{user.email}</p>
            </div>
            <span className="ml-auto px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0" style={{ background: "rgba(197,178,122,0.16)", color: "var(--o-accent-text)" }}>
              {user.role}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
            <Detail label="Department" value={user.department || "—"} />
            <Detail label="Job title" value={user.job_title || "—"} />
          </div>
          <p className="text-xs mt-4" style={{ color: "var(--o-faint)" }}>
            To change your name, role, or department, contact an administrator.
          </p>
        </div>
      )}

      {/* Session */}
      {expiryLabel && (
        <div className="flex items-start gap-3 rounded-[20px] border border-black/[0.06] p-5 mb-5" style={{ background: "var(--o-surface-2)" }}>
          <Clock className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--o-accent)" }} />
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--o-text)" }}>This session signs out automatically</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--o-faint)" }}>
              For security, you&apos;ll be asked to sign in again on <strong style={{ color: "var(--o-accent-text)" }}>{expiryLabel}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Phone app + Face ID: first thing a phone user needs */}
      <PhoneAppPanel />

      {/* Change password */}
      <form onSubmit={submit} className="bg-white rounded-[20px] border border-black/[0.06] p-6">
        <div className="flex items-center gap-2 mb-5">
          <ShieldCheck className="w-4 h-4" style={{ color: "var(--o-accent)" }} />
          <h2 className="text-sm font-bold uppercase tracking-[0.08em]" style={{ color: "var(--o-text)" }}>Change password</h2>
        </div>

        <div className="space-y-4">
          <Field label="Current password">
            <PwInput value={current} onChange={setCurrent} show={show} placeholder="Your current password" autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <PwInput value={next} onChange={setNext} show={show} placeholder="New password" autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <PwInput value={confirm} onChange={setConfirm} show={show} placeholder="Re-enter new password" autoComplete="new-password" />
          </Field>

          <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: "var(--o-muted)" }}>
            <input type="checkbox" checked={show} onChange={() => setShow((s) => !s)} className="w-3.5 h-3.5 rounded accent-[#C5B27A]" />
            Show passwords
          </label>

          <p className="text-xs" style={{ color: "var(--o-faint)" }}>
            Changing your password signs you out of any other devices.
          </p>

          {error && <p className="text-sm" style={{ color: "var(--o-danger)" }}>{error}</p>}

          <div className="flex items-center gap-3 pt-1">
            <button type="submit" disabled={saving || !current || !next || !confirm}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold disabled:opacity-50"
              style={{ background: "var(--o-inverse)", color: "#fff" }}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Update password
            </button>
            {saved && <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--o-success)" }}><Check className="w-4 h-4" />Password updated</span>}
          </div>
        </div>
      </form>

      {/* Email signature */}
      <ContactDetailsPanel />

      <EmailSignaturePanel api={apiAdmin} />

      {/* Two-factor authentication */}
      <AlertsPanel />
      <TwoFactorPanel api={apiAdmin} />

      {/* Active sessions */}
      <SessionsPanel api={apiAdmin} />
    </div>
  );
}

function PwInput({ value, onChange, show, placeholder, autoComplete }: {
  value: string; onChange: (v: string) => void; show: boolean; placeholder: string; autoComplete: string;
}) {
  const [reveal, setReveal] = useState(false);
  return (
    <div className="relative">
      <input
        type={show || reveal ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full text-sm rounded-xl px-3.5 py-2.5 pr-10 border outline-none focus:border-[var(--o-accent)]"
        style={{ borderColor: "rgba(0,0,0,0.12)", background: "var(--o-surface)" }}
      />
      <button type="button" onClick={() => setReveal((r) => !r)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "var(--o-faint)" }} tabIndex={-1} aria-label={show || reveal ? "Hide password" : "Show password"}>
        {show || reveal ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-[0.1em] block mb-1.5" style={{ color: "var(--o-faint)" }}>{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs" style={{ color: "var(--o-faint)" }}>{hint}</span>}
    </label>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] mb-1" style={{ color: "var(--o-faint)" }}>{label}</p>
      <p className="text-sm capitalize" style={{ color: "var(--o-text-2)" }}>{value}</p>
    </div>
  );
}

function initials(name: string): string {
  return name.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}
