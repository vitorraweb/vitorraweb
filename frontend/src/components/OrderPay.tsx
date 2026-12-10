"use client";

import { StatusCard as Centered, StatusTitle as Title, StatusBody as Body, StatusBadge as Badge, StatusNote, Secured, BTN_PRIMARY, BTN_SECONDARY } from "@/components/system/status";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Check, Clock, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { getOrder, getPaymentStatus, payOrder } from "@/lib/api";
import { trackConversion } from "@/lib/google-ads";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import type { Order } from "@/types";

/* ─── Order payment page ──────────────────────────────────────────────────────
   The single, durable place to pay for an order online (FET reservations + the
   coffee shop). Reached from the confirmation email's "Pay now" link, from the
   reserve flow, and as the gateway's return URL (?paid=1). Shows the order, a
   Pay button when it's still owing, and confirms payment on return — so paying
   is never a one-shot redirect that can silently fail.                         */

function money(currency: string, amount: number): string {
  return currency === "UGX"
    ? `UGX ${amount.toLocaleString()}`
    : `${currency === "USD" ? "$" : "€"}${(amount / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Phase = "loading" | "view" | "redirecting" | "confirming" | "pending" | "paid" | "deposit" | "payfailed" | "notfound";

const MAX_ATTEMPTS = 8;
const INTERVAL_MS = 2500;

export default function OrderPay({ reference, justPaid }: { reference: string; justPaid: boolean }) {
  const t = useTranslations("payment");
  const [order, setOrder] = useState<Order | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const cancelled = useRef(false);

  const poll = useCallback(async (from: string = "pending") => {
    cancelled.current = false;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (cancelled.current) return;
      try {
        const s = await getPaymentStatus(reference);
        if (cancelled.current) return;
        if (s.payment_status === "paid") {
          setPhase("paid");
          setOrder((prev) => (prev ? { ...prev, payment_status: "paid" } : prev));
          return;
        }
        // A website deposit settles the first part only: the order goes partial.
        if (s.payment_status === "partial" && from === "pending") {
          const fresh = await getOrder(reference).catch(() => null);
          if (fresh) setOrder(fresh);
          setPhase("deposit");
          return;
        }
      } catch {
        /* transient — keep polling */
      }
      await new Promise((r) => setTimeout(r, INTERVAL_MS));
    }
    if (!cancelled.current) setPhase("pending");
  }, [reference]);

  useEffect(() => {
    cancelled.current = false;
    getOrder(reference)
      .then((o) => {
        if (cancelled.current) return;
        setOrder(o);
        if (o.payment_status === "paid") setPhase("paid");
        else if (justPaid) { setPhase("confirming"); poll(o.payment_status); }
        else setPhase("view");
      })
      .catch(() => !cancelled.current && setPhase("notfound"));
    return () => { cancelled.current = true; };
  }, [reference, justPaid, poll]);

  /* The sale itself, reported once when the gateway confirms it (deposit or
     full payment), so Google, Meta and PostHog can count real purchases. */
  useEffect(() => {
    if (!justPaid || !order || (phase !== "paid" && phase !== "deposit")) return;
    trackConversion("purchase", {
      value: order.currency === "USD" ? order.total / 100 : order.total,
      currency: order.currency,
      transactionId: `paid-${order.reference}`,
      category: isFetOrder(order) ? "FET" : "VARTA",
    });
  }, [justPaid, order, phase]);

  const pay = async () => {
    setPhase("redirecting");
    try {
      const res = await payOrder(reference);
      const url = res.redirect_url;
      if (url) { window.location.assign(url); return; }
      setPhase("payfailed"); // gateway returned no checkout (not live / submit error)
    } catch {
      setPhase("payfailed");
    }
  };

  if (phase === "loading") {
    return <Centered><Loader2 className="w-8 h-8 mx-auto mb-5 animate-spin text-gold-ink" /></Centered>;
  }
  if (phase === "notfound") {
    return (
      <Centered>
        <Badge tone="err"><XCircle className="w-7 h-7 text-alert-ink" strokeWidth={2} /></Badge>
        <Title>{t("errorTitle")}</Title><Body>{t("missingRef")}</Body>
        <Link href="/contact" className={`${BTN_PRIMARY} mt-7`}>{t("contactUs")}</Link>
      </Centered>
    );
  }
  if (phase === "redirecting") {
    return <Centered><Loader2 className="w-8 h-8 mx-auto mb-5 animate-spin text-gold-ink" /><Body>{t("redirecting")}</Body></Centered>;
  }
  if (phase === "confirming") {
    return (
      <Centered>
        <Loader2 className="w-8 h-8 mx-auto mb-6 animate-spin text-gold-ink" />
        <Title>{t("checkingTitle")}</Title><Body>{t("checkingBody")}</Body>
        <Secured label={t("secured")} />
      </Centered>
    );
  }
  if (phase === "paid" && order) {
    return (
      <Centered>
        <Badge tone="ok"><Check className="w-7 h-7 text-gold-ink" strokeWidth={2.5} /></Badge>
        <Title>{t("successTitle")}</Title><Body>{t("successBody", { reference: order.reference })}</Body>
        <StatusNote label={t("successNextLabel")}>{t("successNextBody")}</StatusNote>
        <Link href="/account/orders" className={BTN_PRIMARY}>{t("trackOrder")}<ArrowRight className="w-4 h-4" /></Link>
        {isFetOrder(order) && <ReferralShare reference={order.reference} />}
      </Centered>
    );
  }
  if (phase === "deposit" && order) {
    const balance = order.due_now ?? 0;
    const fitting = order.preferred_installation_date
      ? new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(order.preferred_installation_date))
      : null;
    return (
      <Centered>
        <Badge tone="ok"><Check className="w-7 h-7 text-gold-ink" strokeWidth={2.5} /></Badge>
        <Title>Deposit received</Title>
        <Body>
          {`Thank you. Order ${order.reference} is confirmed${fitting ? ` and your fitting is booked for ${fitting}` : ""}. Our team will call to confirm the time.`}
        </Body>
        {balance > 0 && (
          <StatusNote label="Balance">
              {`${money(order.currency, balance)} is paid when your device is fitted. Your deposit is refundable until then. You can also pay the balance now from this page.`}
            </StatusNote>
        )}
        <button type="button" onClick={() => setPhase("view")} className={BTN_SECONDARY}>View order</button>
        {isFetOrder(order) && <ReferralShare reference={order.reference} />}
      </Centered>
    );
  }
  if (phase === "pending" && order) {
    return (
      <Centered>
        <Badge tone="wait"><Clock className="w-7 h-7 text-gold-ink" strokeWidth={2} /></Badge>
        <Title>{t("pendingTitle")}</Title><Body>{t("pendingBody", { reference: order.reference })}</Body>
        <div className="flex flex-col gap-3 mt-7">
          <button type="button" onClick={() => { setPhase("confirming"); poll(order.payment_status); }} className={BTN_SECONDARY}>{t("refresh")}</button>
          <button type="button" onClick={pay} className={BTN_PRIMARY}>{t("tryAgain")}<ArrowRight className="w-4 h-4" /></button>
        </div>
      </Centered>
    );
  }
  if (phase === "payfailed" && order) {
    return (
      <Centered>
        <Badge tone="err"><XCircle className="w-7 h-7 text-alert-ink" strokeWidth={2} /></Badge>
        <Title>{t("payFailedTitle")}</Title><Body>{t("payFailedBody")}</Body>
        <div className="flex flex-col sm:flex-row gap-3 mt-7">
          <button type="button" onClick={pay} className={`${BTN_SECONDARY} flex-1`}>{t("tryAgain")}</button>
          <Link href="/contact" className={`${BTN_PRIMARY} flex-1`}>{t("contactUs")}</Link>
        </div>
      </Centered>
    );
  }

  if (!order) return null;

  /* ── View: order summary + Pay button ───────────────────────────────────── */
  return (
    <div className="q-scope bg-paper rounded-[28px] border border-line max-w-lg w-full mx-auto overflow-hidden">
      <div className="p-7 md:p-9">
        <span className="t-label text-gold-ink block mb-2">Vitorra Holdings</span>
        <h1 className="t-h2 text-ink mb-1">
          {t("payTitle")}
        </h1>
        <p className="text-sm mb-6 text-ink-muted">{order.reference}</p>

        <p className="t-label text-ink-muted mb-2">{t("orderSummary")}</p>
        <div className="rounded-edge border border-line divide-y divide-line">
          {order.items.map((it) => (
            <div key={it.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm text-ink">{it.product_name}<span className="text-ink-muted"> · {t("qty")} {it.quantity}</span></span>
              <span className="text-sm font-numeric shrink-0 text-ink">{money(order.currency, it.line_total)}</span>
            </div>
          ))}
        </div>
        {order.installment_plan && (
          <div className="mt-4 rounded-edge border border-line divide-y divide-line">
            {order.installment_plan.payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-ink">{p.label ?? "Instalment"}{p.paid_at ? <span className="text-ok-ink"> · paid</span> : null}</span>
                <span className="text-sm font-numeric shrink-0 text-ink">{money(order.currency, p.amount)}</span>
              </div>
            ))}
          </div>
        )}
        {order.preferred_installation_date && (
          <p className="text-sm mt-4 text-ink-soft">
            {`Fitting: ${new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(order.preferred_installation_date))}${order.installation_location ? `, ${order.installation_location}` : ""}`}
          </p>
        )}
      </div>

      <div className="px-7 md:px-9 py-6 border-t border-line bg-paper-deep">
        <button type="button" onClick={pay} className={BTN_PRIMARY}>
          {t("payNow", { amount: money(order.currency, order.due_now ?? order.total) })}
          <ArrowRight className="w-4 h-4" />
        </button>
        <p className="inline-flex items-center gap-1.5 mt-3 text-xs text-ink-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-gold-ink" />
          {t("payNotice")}
        </p>
      </div>
    </div>
  );
}

/* ── Presentational helpers ────────────────────────────────────────────────── */

const isFetOrder = (o: Order) => o.items.some((i) => /FET|fuel eco/i.test(i.product_name));

/* "Give 100,000, get 100,000" (planning/12 §5), offered at the happiest
   moment: right after paying. The link carries only the order reference, never
   a name or phone, and fills the friend's "Referred by" field (FetBuy ?ref=). */
function ReferralShare({ reference }: { reference: string }) {
  const link = `https://vitorra.org/products/fuel-eco-tech/buy?ref=${encodeURIComponent(reference)}`;
  const text = `I just ordered Fuel Eco Tech from Vitorra to cut my fuel costs. Order through this link and you get UGX 100,000 off at fitting: ${link}`;
  return (
    <div className="mt-6 rounded-edge border border-line bg-paper-deep p-5 text-left">
      <p className="t-label text-gold-ink">Give UGX 100,000, get UGX 100,000</p>
      <p className="t-small text-ink-soft mt-2">Share your link. Your friend gets UGX 100,000 off at fitting, and you get UGX 100,000 credit once their device is fitted and paid.</p>
      <a data-no-track href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={`${BTN_SECONDARY} mt-4`}>
        <WhatsAppIcon className="size-4" />Share on WhatsApp
      </a>
    </div>
  );
}
