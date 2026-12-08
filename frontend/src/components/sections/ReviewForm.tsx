"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import { submitReview } from "@/lib/api";

/* Rate an order after fitting or collection (planning/12 §4). One per order,
   checked against the email it was placed with; published only with consent
   and after staff approval.                                                  */
export function ReviewForm({ reference }: { reference: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [town, setTown] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const input = "w-full min-h-12 border border-black/15 bg-white px-4 text-base text-[#1E1E1E] rounded-xl";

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
    return <div className="bg-white rounded-[28px] border border-black/[0.06] p-8 max-w-lg w-full mx-auto mt-6 text-center"><p className="text-[15px] text-[#555]">{msg}</p></div>;
  }

  return (
    <form onSubmit={send} noValidate className="bg-white rounded-[28px] border border-black/[0.06] p-7 md:p-9 max-w-lg w-full mx-auto mt-6 space-y-4">
      <h2 className="text-2xl font-bold text-[#1E1E1E]" style={{ fontFamily: "var(--font-playfair, Georgia, serif)" }}>How did we do?</h2>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} out of 5`} onClick={() => setRating(n)} className="size-11 inline-flex items-center justify-center">
            <Star className="size-7" style={{ color: "#C5B27A" }} fill={n <= rating ? "#C5B27A" : "none"} />
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1500} rows={4} placeholder="What should other drivers know? (optional)" className={`${input} py-3`} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="First name" aria-label="First name" className={input} />
        <input value={town} onChange={(e) => setTown(e.target.value)} maxLength={60} placeholder="Town (optional)" aria-label="Town" className={input} />
      </div>
      <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email you ordered with" aria-label="Email you ordered with" className={input} />
      <label className="flex items-start gap-3 text-sm text-[#555] cursor-pointer">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 accent-[#1E1E1E]" />
        Vitorra may publish my rating, comment, first name and town on its website.
      </label>
      {status === "error" && <p role="alert" className="text-sm text-[#B3261E]">{msg}</p>}
      <button type="submit" disabled={status === "sending"} className="btn-primary w-full justify-center">{status === "sending" && <Loader2 className="size-4 animate-spin" />}Send my review</button>
    </form>
  );
}
