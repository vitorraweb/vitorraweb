"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { desk, firstName, names, shortDate, type Booking, type DeskInfo, type Lookup, type Reason, type Visit } from "@/lib/front-desk";

/* Check in a visitor: 1 who (phone first, so a known customer fills in), 2 why
   (one tap) and consent, then hand over. The foot says who will be alerted. */

export function alertLine(info: DeskInfo, reason: Reason | undefined, staffName: string | null): string {
  if (!reason) return "Pick a reason to see who is told.";
  if (reason.team === "person") return staffName ? `${firstName(staffName)} is alerted now.` : "Choose who they are meeting.";
  const first = reason.team === "operations" && info.operations.length ? info.operations : info.first_line;
  if (!first.length && !info.backup.length) return "Nobody is set up to be alerted yet (Settings → Front desk).";
  return `${names(first)} ${first.length > 1 ? "are" : "is"} alerted now.${info.backup.length ? ` No answer in ${info.escalate_after} min: ${names(info.backup)}.` : ""}`;
}

export function CheckInFlow({ info, booking, onClose, onDone }: { info: DeskInfo; booking?: Booking; onClose: () => void; onDone: (v: Visit) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState(booking ? booking.phone.replace(/^\+256/, "0") : "");
  const [name, setName] = useState(booking?.name ?? "");
  const [company, setCompany] = useState(booking?.company ?? "");
  const [email, setEmail] = useState("");
  const [known, setKnown] = useState<Lookup>(null);
  const [looking, setLooking] = useState(false);
  const [reason, setReason] = useState(booking?.reason ?? "");
  const [staffId, setStaffId] = useState<number | null>(booking?.user_id ?? null);
  const [note, setNote] = useState(booking?.note ?? "");
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const typedName = useRef(Boolean(booking));
  const digits = phone.replace(/\D/g, "");

  // Look the number up once it is long enough to be a phone number.
  useEffect(() => {
    if (digits.length < 9) { setKnown(null); return; }
    setLooking(true);
    const t = setTimeout(() => {
      desk.lookup(phone).then((k) => {
        setKnown(k);
        if (k?.name && !typedName.current) setName(k.name);
        if (k?.company && !company) setCompany(k.company);
        if (k?.email && !email) setEmail(k.email);
      }).catch(() => setKnown(null)).finally(() => setLooking(false));
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);

  const r = info.reasons.find((x) => x.key === reason);
  const staffName = info.staff.find((s) => s.id === staffId)?.name ?? null;
  const canNext = digits.length >= 9 && name.trim().length >= 2;
  const canSave = Boolean(r) && consent && (r?.team !== "person" || staffId !== null);

  const save = async () => {
    setSaving(true); setError("");
    try {
      const v = await desk.checkIn({
        phone, name: name.trim(), company: company.trim() || null, email: email.trim() || null, reason,
        staff_id: r?.team === "person" || booking?.user_id ? staffId : null, note: note.trim() || null, consent, booking_id: booking?.id ?? null,
      });
      onDone(v);
    } catch (e) { setError(e instanceof Error ? e.message : "Nothing was saved. Please try again."); }
    finally { setSaving(false); }
  };

  return (
    <div className="fd-flow" role="dialog" aria-modal="true" aria-label="Check in a visitor">
      <header className="fd-bar">
        <button type="button" className="fd-close" onClick={onClose} aria-label="Cancel check-in"><X className="h-5 w-5" /></button>
        <h1 className="text-[20px] font-bold truncate">{step === 1 ? "Check in a visitor" : `Check in · ${name}`}</h1>
        <ol className="fd-steps ml-auto hidden sm:flex" aria-label="Steps">
          <li data-state={step === 1 ? "on" : "done"}><b>{step === 1 ? 1 : <Check className="h-4 w-4" />}</b>Who</li><hr />
          <li data-state={step === 2 ? "on" : undefined}><b>2</b>Why</li><hr />
          <li><b>3</b>Hand over</li>
        </ol>
      </header>

      <div className="fd-flow-body">
        {step === 1 ? (
          <div className="mx-auto grid max-w-[1100px] gap-7 lg:grid-cols-[1fr_400px]">
            <div className="flex flex-col gap-5">
              <label className="block"><span className="fd-label">Phone number</span>
                <span className="relative fd-phone"><span aria-hidden="true">+256</span>
                  <input className="fd-input" style={{ paddingLeft: 82 }} inputMode="tel" autoComplete="off" autoFocus={!booking} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="7XX XXX XXX" aria-describedby="phone-help" />
                </span>
                <span id="phone-help" className="mt-1.5 block text-[13px]" style={{ color: "var(--o-muted)" }}>{looking ? "Checking our records…" : "Type the number first: if we know them, the rest fills in."}</span>
              </label>
              <label className="block"><span className="fd-label">Name</span>
                <input className="fd-input" value={name} onChange={(e) => { typedName.current = true; setName(e.target.value); }} autoComplete="off" autoCapitalize="words" />
              </label>
              <div className="grid gap-5 md:grid-cols-2">
                <label className="block"><span className="fd-label">Company <i>(if any)</i></span><input className="fd-input" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="off" /></label>
                <label className="block"><span className="fd-label">Email <i>(if they have one)</i></span><input className="fd-input" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" autoCapitalize="none" /></label>
              </div>
            </div>
            {known && (
              <aside className="fd-card self-start" aria-label="Known to us">
                <h2 className="fd-card-title">Known to us <span className="fd-pill ml-auto" data-tone="gold">Returning</span></h2>
                <div className="px-[22px] pb-5 pt-1.5 text-[15px] leading-[22px]" style={{ color: "var(--o-text-2)" }}>
                  <p className="text-[17px] font-bold" style={{ color: "var(--o-text)" }}>{known.name}</p>
                  {known.company && <p>{known.company}</p>}
                  <ul className="mt-3.5 flex flex-col gap-2.5">
                    {known.history.map((h, i) => <li key={i}><b style={{ color: "var(--o-text)" }}>{shortDate(h.at)}</b> · {h.text}</li>)}
                    <li>{known.visits ? `Visited the office ${known.visits} ${known.visits === 1 ? "time" : "times"} before` : "First visit to the office"}</li>
                  </ul>
                </div>
              </aside>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-[1100px]">
            <p className="fd-label">What have they come for?</p>
            <div className="fd-opts" role="group" aria-label="Reason for the visit">
              {info.reasons.map((x) => (
                <button key={x.key} type="button" className="fd-opt" aria-pressed={reason === x.key} onClick={() => setReason(x.key)}>
                  {x.label}<small>{x.team === "person" ? "choose a person" : x.team === "operations" ? "Operations" : "Sales"}</small>
                </button>
              ))}
            </div>
            {r?.team === "person" && (
              <div className="mt-6"><p className="fd-label">Who are they meeting?</p>
                <div className="fd-chips" role="group" aria-label="Who they are meeting">
                  {info.staff.map((s) => <button key={s.id} type="button" className="fd-chip" aria-pressed={staffId === s.id} onClick={() => setStaffId(s.id)}>{s.name}</button>)}
                </div>
              </div>
            )}
            <label className="mt-6 block"><span className="fd-label">Anything they should know? <i>(optional)</i></span>
              <textarea className="fd-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </label>
            <label className="fd-tick mt-5">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>The visitor agrees that Vitorra keeps their name and number to deal with this visit and follow up. <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className="underline">Privacy notice</a></span>
            </label>
            {error && <p className="fd-err" role="alert">{error}</p>}
          </div>
        )}
      </div>

      <footer className="fd-foot">
        {step === 1 ? (
          <>
            <span className="note">{known?.name ? "Filled in from our records. Check the name with the visitor." : "Phone number and name are needed."}</span>
            <button type="button" className="fd-btn fd-btn-filled ml-auto" disabled={!canNext} onClick={() => setStep(2)}>Next: reason for visit</button>
          </>
        ) : (
          <>
            <button type="button" className="fd-btn fd-btn-tonal" onClick={() => setStep(1)}>Back</button>
            <span className="note">{booking?.user_id && r?.team !== "person" ? `${firstName(staffName)} is alerted now.` : alertLine(info, r, staffName)}</span>
            <button type="button" className="fd-btn fd-btn-filled" disabled={!canSave || saving} onClick={() => void save()}>
              {saving && <Loader2 className="h-5 w-5 animate-spin" />}Check in and tell {r?.team === "operations" ? "Operations" : r?.team === "person" ? firstName(staffName) || "them" : "Sales"}
            </button>
          </>
        )}
      </footer>
    </div>
  );
}
