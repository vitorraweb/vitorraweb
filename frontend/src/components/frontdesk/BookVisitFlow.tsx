"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, MessageCircle, X } from "lucide-react";
import { desk, firstName, kampalaDay, whatsappConfirm, type Booking, type DeskInfo } from "@/lib/front-desk";

/* Book a visit ahead: who, why, with whom, which day, a free half-hour.
   The button spells out the booking; afterwards one tap sends WhatsApp.  */

const nextOpenDays = (n: number) => {
  const out: Date[] = [];
  const d = new Date(`${kampalaDay(new Date())}T12:00:00`);
  while (out.length < n) { if (d.getDay() !== 0) out.push(new Date(d)); d.setDate(d.getDate() + 1); }
  return out;
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const label = (d: Date, i: number) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }));

export function BookVisitFlow({ info, onClose, onDone }: { info: DeskInfo; onClose: () => void; onDone: (b: Booking) => void }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [reason, setReason] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [everyone, setEveryone] = useState(false);
  const days = useMemo(() => nextOpenDays(6), []);
  const [date, setDate] = useState(ymd(days[1] ?? days[0]!));
  const [slots, setSlots] = useState<{ time: string; free: boolean }[] | null>(null);
  const [at, setAt] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<Booking | null>(null);

  useEffect(() => {
    let on = true;
    setSlots(null); setAt("");
    desk.slots(date, userId).then((s) => on && setSlots(s)).catch(() => on && setSlots([]));
    return () => { on = false; };
  }, [date, userId]);

  const people = everyone ? info.staff : info.staff.filter((s) => s.sales);
  const withName = info.staff.find((s) => s.id === userId)?.name ?? null;
  const day = new Date(`${date}T12:00:00`);
  const dayText = day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const ok = phone.replace(/\D/g, "").length >= 9 && name.trim().length >= 2 && reason && at;

  const save = async () => {
    setSaving(true); setError("");
    try {
      setBooked(await desk.book({ phone, name: name.trim(), company: company.trim() || null, reason, user_id: userId, date, time: at, note: note.trim() || null }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nothing was saved. Please try again.");
      desk.slots(date, userId).then(setSlots).catch(() => {});
    } finally { setSaving(false); }
  };

  if (booked) {
    return (
      <div className="fd-flow" role="dialog" aria-modal="true" aria-label="Visit booked">
        <div className="fd-flow-body grid place-items-center text-center">
          <div className="max-w-[560px]">
            <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full" style={{ background: "var(--o-success-bg)", color: "var(--o-success)" }}><Check className="h-9 w-9" /></span>
            <h1 className="mt-5 text-[30px] font-extrabold">Booked</h1>
            <p className="mt-2 text-[18px]" style={{ color: "var(--o-text-2)" }}>{booked.name} · {dayText}, {at}{booked.with ? ` with ${firstName(booked.with)}` : ""}. {booked.with ? `${firstName(booked.with)} has been told.` : "Sales has been told."}</p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <a href={whatsappConfirm(booked)} target="_blank" rel="noopener noreferrer" className="fd-btn fd-btn-filled"><MessageCircle className="h-5 w-5" />Send WhatsApp confirmation</a>
              <button type="button" className="fd-btn fd-btn-text" onClick={() => onDone(booked)}>Done</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fd-flow" role="dialog" aria-modal="true" aria-label="Book a visit">
      <header className="fd-bar">
        <button type="button" className="fd-close" onClick={onClose} aria-label="Cancel booking"><X className="h-5 w-5" /></button>
        <h1 className="text-[20px] font-bold">Book a visit</h1>
      </header>
      <div className="fd-flow-body">
        <div className="mx-auto grid max-w-[1100px] gap-8 lg:grid-cols-2">
          <div className="flex flex-col gap-5">
            <label className="block"><span className="fd-label">Phone number</span>
              <span className="relative fd-phone"><span aria-hidden="true">+256</span><input className="fd-input" style={{ paddingLeft: 82 }} inputMode="tel" autoComplete="off" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="7XX XXX XXX" /></span>
            </label>
            <label className="block"><span className="fd-label">Name</span><input className="fd-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="words" /></label>
            <label className="block"><span className="fd-label">Company <i>(if any)</i></span><input className="fd-input" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="off" /></label>
            <div><p className="fd-label">Reason</p>
              <div className="fd-chips" role="group" aria-label="Reason">
                {info.reasons.map((r) => <button key={r.key} type="button" className="fd-chip" aria-pressed={reason === r.key} onClick={() => setReason(r.key)}>{r.label}</button>)}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-5">
            <div><p className="fd-label">With</p>
              <div className="fd-chips" role="group" aria-label="With whom">
                {people.map((s) => <button key={s.id} type="button" className="fd-chip" aria-pressed={userId === s.id} onClick={() => setUserId(s.id)}>{everyone ? s.name : firstName(s.name)}</button>)}
                <button type="button" className="fd-chip" aria-pressed={userId === null} onClick={() => setUserId(null)}>Anyone in Sales</button>
                {!everyone && <button type="button" className="fd-chip" onClick={() => setEveryone(true)}>Someone else…</button>}
              </div>
            </div>
            <div><p className="fd-label">Day</p>
              <div className="fd-chips" role="group" aria-label="Day">
                {days.map((d, i) => <button key={ymd(d)} type="button" className="fd-chip" aria-pressed={date === ymd(d)} onClick={() => setDate(ymd(d))}>{label(d, i)}</button>)}
                <label className="fd-chip cursor-pointer gap-2">Other date<input type="date" min={ymd(days[0]!)} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-[9.5rem] bg-transparent text-[15px]" aria-label="Pick another date" /></label>
              </div>
            </div>
            <div><p className="fd-label">Time · {withName ? `${firstName(withName)}'s free times` : "free times"}</p>
              {slots === null ? <p className="fd-empty !p-0">Loading…</p> : slots.length === 0 ? <p className="text-[15px]" style={{ color: "var(--o-muted)" }}>The office is closed that day. Pick another day.</p> : (
                <div className="fd-slots" role="group" aria-label="Time">
                  {slots.map((s) => <button key={s.time} type="button" className="fd-slot" disabled={!s.free} aria-pressed={at === s.time} onClick={() => setAt(s.time)} aria-label={s.free ? s.time : `${s.time}, taken`}>{s.time}</button>)}
                </div>
              )}
            </div>
            <label className="block"><span className="fd-label">Note <i>(optional)</i></span><input className="fd-input !text-[17px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. bringing two vehicles" maxLength={500} /></label>
            {error && <p className="fd-err" role="alert">{error}</p>}
          </div>
        </div>
      </div>
      <footer className="fd-foot">
        <span className="note">{withName ? `${firstName(withName)} is told now and reminded on the morning of the visit.` : "Sales is told now and reminded on the morning of the visit."}</span>
        <button type="button" className="fd-btn fd-btn-filled" disabled={!ok || saving} onClick={() => void save()}>
          {saving && <Loader2 className="h-5 w-5 animate-spin" />}{at ? `Book ${dayText}, ${at}${withName ? ` with ${firstName(withName)}` : ""}` : "Book the visit"}
        </button>
      </footer>
    </div>
  );
}
