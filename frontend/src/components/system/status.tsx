import { ShieldCheck } from "lucide-react";

/* ─── Status cards — order, payment and invoice pages ─────────────────────────
   One set of pieces for every "after you click Buy" page (order and payment,
   payment return, invoice payment, reviews), in the Quiet Authority tokens,
   so these pages look like the rest of the site and cannot drift apart again.
   Replaces three private copies that still used the 2026-06 bubble style.   */

export const BTN_PRIMARY = "q-btn w-full min-h-12 bg-ink text-paper hover:bg-black inline-flex items-center justify-center gap-2 disabled:opacity-70";
export const BTN_SECONDARY = "q-btn w-full min-h-12 border border-line-strong text-ink hover:border-ink inline-flex items-center justify-center gap-2";

/** The page's one card: paper, hairline, small corners. `align="left"` for summaries. */
export function StatusCard({ children, align = "center", flush = false }: { children: React.ReactNode; align?: "center" | "left"; flush?: boolean }) {
  return (
    <div className={`q-scope w-full max-w-lg mx-auto rounded-frame border border-line-strong bg-paper ${flush ? "overflow-hidden" : "p-7 sm:p-10"} ${align === "center" ? "text-center" : "text-left"}`}>
      {children}
    </div>
  );
}

export function StatusTitle({ children, as: Tag = "h1" }: { children: React.ReactNode; as?: "h1" | "h2" }) {
  return <Tag className="t-h2 text-ink mb-3">{children}</Tag>;
}

export function StatusBody({ children }: { children: React.ReactNode }) {
  return <p className="t-body text-ink-soft max-w-md mx-auto">{children}</p>;
}

/** Round icon well above the title. */
export function StatusBadge({ tone, children }: { tone: "ok" | "err" | "wait"; children: React.ReactNode }) {
  const cls = tone === "err" ? "border-alert-ink/40 bg-alert-ink/10 text-alert-ink" : tone === "ok" ? "border-ok-ink/40 bg-ok-ink/10 text-ok-ink" : "border-gold/60 bg-gold/15 text-gold-ink";
  return <div className={`mx-auto mb-6 flex size-16 items-center justify-center rounded-full border ${cls}`}>{children}</div>;
}

/** A small labelled panel: "What happens next", "Balance", etc. */
export function StatusNote({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 mb-7 rounded-frame border border-line bg-paper-deep p-5 text-left">
      <p className="t-label text-gold-ink mb-2">{label}</p>
      <div className="t-small text-ink-soft">{children}</div>
    </div>
  );
}

export function Secured({ label }: { label: string }) {
  return (
    <p className="inline-flex items-center gap-1.5 mt-6 t-small text-ink-muted">
      <ShieldCheck className="size-3.5 text-gold-ink" aria-hidden="true" />
      {label}
    </p>
  );
}
