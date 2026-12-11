"use client";

import { useState } from "react";
import { Loader2, Phone } from "lucide-react";
import { telUrl } from "@/components/crm/crm";
import { callThroughLine, usePhoneLine } from "@/lib/phone-line";

/** Call a customer: through the Vitorra number when the line is connected (it rings you
 *  first, then them, and logs the call), otherwise straight from this device. */
export function CallButton({ phone, name, className = "c-btn c-btn-ghost", label, onStart }: { phone: string | null; name: string; className?: string; label?: string; onStart?: () => void }) {
  const line = usePhoneLine();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const tel = telUrl(phone);
  if (!tel || !phone) return null;

  if (!line?.ready) {
    return <a href={tel} onClick={onStart} className={className} title={`Call ${phone}`} aria-label={label ? undefined : `Call ${name}`}><Phone className="h-4 w-4" />{label}</a>;
  }
  const call = async () => {
    onStart?.();
    setBusy(true); setMsg("");
    setMsg(await callThroughLine(phone));
    setBusy(false);
    setTimeout(() => setMsg(""), 8000);
  };
  return (
    <span className="relative inline-flex">
      <button type="button" onClick={() => void call()} disabled={busy} className={className} title={`Call ${phone} through the Vitorra number`} aria-label={label ? undefined : `Call ${name} through the Vitorra number`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}{label}
      </button>
      {msg && <span role="status" className="absolute right-0 top-full z-20 mt-1 w-64 rounded-[12px] border border-line bg-paper px-3 py-2 text-[12.5px] text-ink-soft" style={{ boxShadow: "var(--o-shadow-pop)" }}>{msg}</span>}
    </span>
  );
}
