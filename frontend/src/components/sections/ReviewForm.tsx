"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import { submitReview } from "@/lib/api";
import { StatusCard, StatusTitle, StatusBody, BTN_PRIMARY } from "@/components/system/status";

/* Rate an order after fitting or collection (planning/12 §4). One per order,
   checked against the email it was placed with; published only with consent
   and after staff approval.                                                  */
const input = "w-full min-h-12 border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-ink-muted";

export function ReviewForm({ reference }: { reference: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [town, setTown] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating || !name.trim() || !email.trim() || !consent) { setStatus("error"); setMsg("Choose a rating, add your name and email, and tick the box."); return; }
    setStatus("sending");
    try {
      setMsg(await submitReview(reference, { email: email.trim(), rating, comment: comment.trim() || undefined, display_name: name.trim(), town: town.trim() || undefined, consent }));
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setMsg(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  };

  if (status === "done") {
    return <div className="mt-6 w-full"><StatusCard><StatusBody>{msg}</StatusBody></StatusCard></div>;
  }

  return (
    <div className="mt-6 w-full">
      <StatusCard align="left">
        <form onSubmit={send} noValidate className="space-y-4">
          <StatusTitle as="h2">How did we do?</StatusTitle>
          <div role="radiogroup" aria-label="Rating" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} out of 5`} onClick={() => setRating(n)} className="size-11 inline-flex items-center justify-center text-gold-ink">
                <Star className="size-7" fill={n <= rating ? "currentColor" : "none"} aria-hidden="true" />
              </button>
            ))}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1500} rows={4} placeholder="What should other drivers know? (optional)" className={`${input} py-3`} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="First name" aria-label="First name" className={input} />
            <input value={town} onChange={(e) => setTown(e.target.value)} maxLength={60} placeholder="Town (optional)" aria-label="Town" className={input} />
          </div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email you ordered with" aria-label="Email you ordered with" className={input} />
          <label className="flex items-start gap-3 t-small text-ink-soft cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 accent-[var(--color-ink)]" />
            Vitorra may publish my rating, comment, first name and town on its website.
          </label>
          {status === "error" && <p role="alert" className="t-small text-alert-ink">{msg}</p>}
          <button type="submit" disabled={status === "sending"} className={BTN_PRIMARY}>{status === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Send my review</button>
        </form>
      </StatusCard>
    </div>
  );
}
