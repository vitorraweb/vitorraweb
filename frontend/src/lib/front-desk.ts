import { apiAdmin } from "@/lib/auth";

/* ─── Front desk (reception tablet) data and calls ───────────────────────────
   Backend: ReceptionController. Times are shown in Kampala time.            */

export type Visit = {
  id: number; name: string; company: string | null; phone: string; reason: string; reason_label: string;
  staff: string | null; staff_id: number | null; note: string | null; status: "waiting" | "coming" | "busy" | "met" | "left";
  status_line: string; tone: "ok" | "warn" | "bad" | "muted"; say: string | null; overdue: boolean; open: boolean;
  checked_in_at: string; met_at: string | null; waited: number; answered_by: string | null; met_by: string | null;
  outcome: string | null; outcome_label: string | null; events?: { at: string; text: string }[];
};
export type Booking = {
  id: number; name: string; phone: string; company: string | null; reason: string; reason_label: string;
  with: string | null; user_id: number | null; starts_at: string; minutes: number; note: string | null; status: string;
};
export type Today = { here: Visit[]; booked: Booking[]; seen_today: number; left_unseen_today: number; average_wait: number | null; as_at: string };
export type Reason = { key: string; label: string; team: "sales" | "operations" | "person" };
export type DeskInfo = {
  staff: { id: number; name: string; sales: boolean }[]; reasons: Reason[]; escalate_after: number; overdue_after: number;
  first_line: string[]; backup: string[]; operations: string[];
};
export type Lookup = { name: string | null; company: string | null; email: string | null; visits: number; history: { at: string; text: string }[] } | null;

const TZ = "Africa/Kampala";
export const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
export const dayTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit" });
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short" });
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
export const firstName = (name: string | null | undefined) => (name ?? "").split(/\s+/)[0] ?? "";
/** Kampala calendar date (YYYY-MM-DD) for a Date. */
export const kampalaDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
export const names = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0] ?? "");

export const desk = {
  today: () => apiAdmin<Today>("/admin/reception/today"),
  info: () => apiAdmin<DeskInfo>("/admin/reception/staff"),
  lookup: (phone: string) => apiAdmin<{ data: Lookup }>(`/admin/reception/lookup?phone=${encodeURIComponent(phone)}`).then((r) => r.data),
  checkIn: (body: Record<string, unknown>) => apiAdmin<{ data: Visit }>("/admin/reception/visits", { method: "POST", body: JSON.stringify(body) }).then((r) => r.data),
  visit: (id: number) => apiAdmin<{ data: Visit }>(`/admin/reception/visits/${id}`).then((r) => r.data),
  change: (id: number, body: Record<string, unknown>) => apiAdmin<{ data: Visit }>(`/admin/reception/visits/${id}`, { method: "PATCH", body: JSON.stringify(body) }).then((r) => r.data),
  act: (id: number, action: "met" | "left" | "realert") => apiAdmin<{ data: Visit }>(`/admin/reception/visits/${id}/${action}`, { method: "POST" }).then((r) => r.data),
  bookings: (from: string) => apiAdmin<{ from: string; data: Booking[] }>(`/admin/reception/bookings?from=${from}`),
  slots: (date: string, userId: number | null) => apiAdmin<{ data: { time: string; free: boolean }[] }>(`/admin/reception/slots?date=${date}${userId ? `&user_id=${userId}` : ""}`).then((r) => r.data),
  book: (body: Record<string, unknown>) => apiAdmin<{ data: Booking }>("/admin/reception/bookings", { method: "POST", body: JSON.stringify(body) }).then((r) => r.data),
  cancel: (id: number) => apiAdmin<{ data: Booking }>(`/admin/reception/bookings/${id}/cancel`, { method: "POST", body: "{}" }).then((r) => r.data),
  visitorsBook: (period: string, q: string) => apiAdmin<{ data: Visit[]; total: number; average_wait: number | null }>(`/admin/reception/book?period=${period}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
  mine: () => apiAdmin<{ data: Visit[] }>("/admin/reception/mine").then((r) => r.data),
  answer: (id: number, answer: "coming" | "busy" | "pass") => apiAdmin<{ data: Visit }>(`/admin/reception/visits/${id}/answer`, { method: "POST", body: JSON.stringify({ answer }) }).then((r) => r.data),
  metByMe: (id: number) => apiAdmin<{ data: Visit }>(`/admin/reception/visits/${id}/met-by-me`, { method: "POST" }).then((r) => r.data),
};

/** A WhatsApp confirmation the receptionist sends with one tap (until text messages exist). */
export function whatsappConfirm(b: Booking): string {
  const d = b.phone.replace(/\D/g, "");
  const when = new Date(b.starts_at).toLocaleString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const text = `Hello ${firstName(b.name)}, this is Vitorra Holdings. Your visit is booked for ${when}${b.with ? ` with ${firstName(b.with)}` : ""}. See you then. If you need to change it, reply to this message.`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
