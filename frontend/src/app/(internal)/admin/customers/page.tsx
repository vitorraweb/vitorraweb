"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Loader2, ChevronDown, Mail, Phone, Building2, MapPin, StickyNote,
  MessageSquare, ShoppingCart, FileText, ChevronLeft, ChevronRight,
  Save, Send, Pencil, X, Download, Plus, Tag, Paperclip, Users, Circle,
} from "lucide-react";
import { apiAdmin, downloadCsv, downloadFile, uploadAdmin, auth } from "@/lib/auth";
import { PageHeader, Empty, formatDate } from "@/components/admin/admin-ui";

type Contact = {
  email: string; name: string; company: string | null; phone: string | null; country: string | null;
  enquiries: number; orders: number; messages: number; first_seen: string; last_activity: string; has_note: boolean;
  has_unread: boolean;
  tags: string[];
};
type Attachment = { index: number; name: string; size: number };
type Communication = {
  id: number; direction: "inbound" | "outbound"; channel: "email" | "portal";
  subject: string | null; body: string; cc: string[] | null; attachments: Attachment[];
  sender: { id: number; name: string } | null; created_at: string;
};
type Assignee = { id: number; name: string; email: string; department: string | null };
type Detail = {
  email: string;
  enquiries: { id: number; product_category: string | null; message: string; status: string; assigned_to: string | null; created_at: string }[];
  orders: { id: number; reference: string; currency: string; total: number; status: string; payment_status: string; created_at: string }[];
  messages: { id: number; subject: string | null; message: string; status: string; created_at: string }[];
  communications: Communication[];
  note: string | null;
  override_name: string | null;
  override_phone: string | null;
  override_company: string | null;
  override_country: string | null;
  tags: string[];
};
type Template = { id: number; name: string; subject: string; body: string; category: string | null };
type ThreadItem = {
  key: string; direction: "in" | "out"; label: string; text: string; date: string; sender?: string;
  channel?: "email" | "portal"; communicationId?: number; attachments?: Attachment[];
};

/** ?q= on arrival — the command palette links straight to a match. */
const initialQ = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("q") ?? "" : "";

const money = (currency: string, total: number) =>
  currency === "USD"
    ? `$${(total / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `UGX ${total.toLocaleString("en-US")}`;

export default function CustomersPage() {
  const [list, setList]       = useState<Contact[]>([]);
  const [meta, setMeta]       = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [q, setQ]             = useState(initialQ);
  const [appliedQ, setApplied] = useState(initialQ);
  const [page, setPage]       = useState(1);
  const [open, setOpen]       = useState<string | null>(null);
  const [detail, setDetail]   = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const me = auth.getUser();

  // Note
  const [note, setNote]           = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Reply
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody]       = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [ccList, setCcList]             = useState<string[]>([]);
  const [ccPickerOpen, setCcPickerOpen] = useState(false);
  const [attachFiles, setAttachFiles]   = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Edit info
  const [editingInfo, setEditingInfo]   = useState(false);
  const [infoForm, setInfoForm]         = useState({ name: "", phone: "", company: "", country: "" });
  const [savingInfo, setSavingInfo]     = useState(false);

  // Tags
  const [tags, setTags]         = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [savingTags, setSavingTags] = useState(false);
  const [exporting, setExporting]   = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (appliedQ) params.set("q", appliedQ);
      params.set("page", String(page));
      const res = await apiAdmin<{ data: Contact[]; current_page: number; last_page: number; total: number; assignees: Assignee[] }>(
        `/admin/customers?${params.toString()}`
      );
      setList(res.data);
      setMeta({ current_page: res.current_page, last_page: res.last_page, total: res.total });
      setAssignees(res.assignees ?? []);
    } catch { setList([]); }
    finally { setLoading(false); }
  }, [appliedQ, page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    apiAdmin<Template[]>("/admin/templates").then((r) => setTemplates(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  const search = () => { setLoading(true); setPage(1); setApplied(q.trim()); };
  const goPage = (p: number) => { setLoading(true); setOpen(null); setPage(p); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement)) setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const expand = async (email: string) => {
    if (open === email) { setOpen(null); return; }
    setOpen(email); setDetail(null); setDetailLoading(true);
    setReplySubject(""); setReplyBody(""); setEditingInfo(false); setTagInput("");
    setCcList([]); setAttachFiles([]); setCcPickerOpen(false);
    setList((l) => l.map((c) => (c.email.toLowerCase() === email.toLowerCase() ? { ...c, has_unread: false } : c)));
    try {
      const res = await apiAdmin<{ data: Detail }>(`/admin/customers/detail?email=${encodeURIComponent(email)}`);
      setDetail(res.data);
      setNote(res.data.note ?? "");
      setTags(res.data.tags ?? []);
      setInfoForm({
        name:    res.data.override_name    ?? "",
        phone:   res.data.override_phone   ?? "",
        company: res.data.override_company ?? "",
        country: res.data.override_country ?? "",
      });
    } catch { setDetail(null); }
    finally { setDetailLoading(false); }
  };

  const saveNote = async (email: string) => {
    setSavingNote(true);
    try {
      await apiAdmin("/admin/customers/note", { method: "PUT", body: JSON.stringify({ email, note: note || null }) });
      setList((l) => l.map((c) => (c.email.toLowerCase() === email.toLowerCase() ? { ...c, has_note: !!note.trim() } : c)));
    } catch { /* ignore */ }
    finally { setSavingNote(false); }
  };

  const saveInfo = async (email: string) => {
    setSavingInfo(true);
    try {
      await apiAdmin("/admin/customers/info", {
        method: "PUT",
        body: JSON.stringify({
          email,
          override_name:    infoForm.name.trim()    || null,
          override_phone:   infoForm.phone.trim()   || null,
          override_company: infoForm.company.trim() || null,
          override_country: infoForm.country.trim() || null,
        }),
      });
      setList((l) => l.map((c) => {
        if (c.email.toLowerCase() !== email.toLowerCase()) return c;
        return {
          ...c,
          name:    infoForm.name.trim()    || c.name,
          phone:   infoForm.phone.trim()   || c.phone,
          company: infoForm.company.trim() || c.company,
          country: infoForm.country.trim() || c.country,
        };
      }));
      setEditingInfo(false);
    } catch { /* ignore */ }
    finally { setSavingInfo(false); }
  };

  const saveTags = async (email: string, nextTags: string[]) => {
    setSavingTags(true);
    try {
      await apiAdmin("/admin/customers/tags", { method: "PUT", body: JSON.stringify({ email, tags: nextTags }) });
      setTags(nextTags);
      setList((l) => l.map((c) => c.email.toLowerCase() === email.toLowerCase() ? { ...c, tags: nextTags } : c));
    } catch { /* ignore */ }
    finally { setSavingTags(false); }
  };

  const addTag = (email: string) => {
    const t = tagInput.trim();
    if (!t || tags.includes(t)) { setTagInput(""); return; }
    const next = [...tags, t];
    setTagInput("");
    saveTags(email, next);
  };

  const removeTag = (email: string, tag: string) => {
    saveTags(email, tags.filter((t) => t !== tag));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadCsv("/admin/customers/export", `customers-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch { /* ignore */ }
    finally { setExporting(false); }
  };

  const applyTemplate = (t: Template) => {
    setReplySubject(t.subject);
    setReplyBody(t.body);
    setTemplateOpen(false);
  };

  const sendReply = async (email: string, name: string) => {
    if (!replyBody.trim()) return;
    setSendingReply(true);
    try {
      const form = new FormData();
      form.append("email", email);
      if (name) form.append("name", name);
      if (replySubject.trim()) form.append("subject", replySubject.trim());
      form.append("body", replyBody.trim());
      ccList.forEach((c) => form.append("cc[]", c));
      attachFiles.forEach((f) => form.append("attachments[]", f));

      const res = await uploadAdmin<{ data: Communication }>("/admin/communications", form);
      setDetail((d) => (d ? { ...d, communications: [res.data, ...d.communications] } : d));
      setReplySubject(""); setReplyBody(""); setCcList([]); setAttachFiles([]);
      if (fileRef.current) fileRef.current.value = "";
    } catch { /* ignore */ }
    finally { setSendingReply(false); }
  };

  const toggleCc = (email: string) => {
    setCcList((l) => (l.includes(email) ? l.filter((e) => e !== email) : [...l, email]));
  };

  const openContact = open ? list.find((x) => x.email === open) ?? null : null;

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Everyone who has enquired, ordered or written in, one row per email."
        actions={
          <button onClick={handleExport} disabled={exporting} className="c-btn">
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}Export
          </button>
        }
      />

      <div className="c-toolbar">
        <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex items-center gap-1 flex-1 min-w-[14rem]">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, company…" className="c-input flex-1" aria-label="Search customers" />
          <button type="submit" className="c-btn">Search</button>
        </form>
        {appliedQ && <button onClick={() => { setQ(""); setLoading(true); setPage(1); setApplied(""); }} className="c-btn c-btn-ghost text-ink-muted"><X className="w-3.5 h-3.5" />Clear</button>}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-[13px] text-ink-muted"><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>
      ) : list.length === 0 ? (
        <Empty label={appliedQ ? `No customers match “${appliedQ}”.` : "No customers yet."} />
      ) : (
        <>
          <div className="c-panel overflow-x-auto">
            <table className="c-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Email</th>
                  <th className="text-right">Enquiries</th>
                  <th className="text-right">Orders</th>
                  <th className="text-right">Messages</th>
                  <th>Last active</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.email} className="c-row" data-open={open === c.email} onClick={() => expand(c.email)}>
                    <td className="max-w-[15rem]">
                      <span className="flex items-center gap-1.5">
                        {c.has_unread && <Circle className="w-2 h-2 shrink-0 fill-gold text-gold" aria-label="Unread" />}
                        <span className="font-medium text-ink truncate">{c.name || c.email}</span>
                        {c.has_note && <StickyNote className="w-3.5 h-3.5 shrink-0 text-gold-ink" aria-label="Has a note" />}
                      </span>
                      {c.tags?.length > 0 && <span className="block text-[11px] text-ink-muted truncate">{c.tags.join(", ")}</span>}
                    </td>
                    <td className="max-w-[12rem] truncate">{c.company ?? <span className="text-ink-muted">—</span>}</td>
                    <td className="max-w-[16rem] truncate">{c.email}</td>
                    <td className="text-right tabular-nums">{c.enquiries || <span className="text-ink-muted">0</span>}</td>
                    <td className="text-right tabular-nums">{c.orders || <span className="text-ink-muted">0</span>}</td>
                    <td className="text-right tabular-nums">{c.messages || <span className="text-ink-muted">0</span>}</td>
                    <td className="whitespace-nowrap text-ink-muted">{new Date(c.last_activity).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-3 mt-3 text-[12px] text-ink-muted">
            <span>{meta.total.toLocaleString("en-GB")} contact{meta.total === 1 ? "" : "s"}</span>
            {meta.last_page > 1 && (
              <span className="flex items-center gap-1">
                <button aria-label="Previous page" disabled={meta.current_page <= 1} onClick={() => goPage(meta.current_page - 1)} className="c-btn !px-2"><ChevronLeft className="w-4 h-4" /></button>
                <span className="px-2">Page {meta.current_page} of {meta.last_page}</span>
                <button aria-label="Next page" disabled={meta.current_page >= meta.last_page} onClick={() => goPage(meta.current_page + 1)} className="c-btn !px-2"><ChevronRight className="w-4 h-4" /></button>
              </span>
            )}
          </div>
        </>
      )}

      {/* Record panel: the full customer opens beside the list, Odoo-style,
          so you keep your place in the table. */}
      {openContact && (() => {
        const c = openContact;
        return (
          <>
            <div className="fixed inset-0 top-12 z-30 bg-ink/20 lg:bg-transparent lg:pointer-events-none" onClick={() => expand(c.email)} />
            <aside aria-label={`Customer ${c.name || c.email}`} className="fixed right-0 top-12 bottom-0 z-30 w-full sm:w-[620px] bg-paper border-l border-line shadow-[-12px_0_40px_rgba(0,0,0,0.08)] flex flex-col">
              <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line shrink-0">
                <div className="min-w-0">
                  <p className="font-serif text-[20px] leading-tight text-ink truncate">{c.name || c.email}</p>
                  <p className="text-[12px] text-ink-muted truncate mt-0.5">
                    {[c.company, `first seen ${new Date(c.first_seen).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {c.enquiries > 0 && <CountChip icon={MessageSquare} n={c.enquiries} />}
                  {c.orders > 0    && <CountChip icon={ShoppingCart}   n={c.orders} />}
                  {c.messages > 0  && <CountChip icon={FileText}       n={c.messages} />}
                  <button onClick={() => expand(c.email)} aria-label="Close" className="c-icon-btn"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                  <div className="px-5 pb-6 pt-1">

                    {/* Contact info row + edit */}
                    <div className="flex items-start justify-between gap-2 my-3">
                      {!editingInfo ? (
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs" style={{ color: "var(--o-text-2)" }}>
                          <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 hover:underline"><Mail className="w-3.5 h-3.5" style={{ color: "var(--o-accent)" }} />{c.email}</a>
                          {c.phone   && <span className="flex items-center gap-1.5"><Phone     className="w-3.5 h-3.5" style={{ color: "var(--o-accent)" }} />{c.phone}</span>}
                          {c.company && <span className="flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5" style={{ color: "var(--o-accent)" }} />{c.company}</span>}
                          {c.country && <span className="flex items-center gap-1.5"><MapPin     className="w-3.5 h-3.5" style={{ color: "var(--o-accent)" }} />{c.country}</span>}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 text-sm">
                          {(["name", "phone", "company", "country"] as const).map((field) => (
                            <div key={field}>
                              <label className="text-[10px] font-bold uppercase tracking-[0.08em] mb-0.5 block" style={{ color: "var(--o-faint)" }}>{field}</label>
                              <input value={infoForm[field]} onChange={(e) => setInfoForm((f) => ({ ...f, [field]: e.target.value }))}
                                placeholder={`Override ${field}…`}
                                className="w-full rounded-xl px-3 py-1.5 border text-sm outline-none"
                                style={{ borderColor: "rgba(0,0,0,0.12)", background: "var(--o-surface)" }} />
                            </div>
                          ))}
                          <div className="sm:col-span-2 flex items-center gap-2 mt-1">
                            <button onClick={() => saveInfo(c.email)} disabled={savingInfo}
                              className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-1.5 rounded-full disabled:opacity-50"
                              style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>
                              {savingInfo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}Save
                            </button>
                            <button onClick={() => setEditingInfo(false)} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-1.5 rounded-full"
                              style={{ background: "var(--o-surface-2)", color: "var(--o-text-2)" }}>
                              <X className="w-3.5 h-3.5" />Cancel
                            </button>
                          </div>
                        </div>
                      )}
                      {!editingInfo && (
                        <button onClick={() => setEditingInfo(true)} className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
                          style={{ background: "var(--o-surface-2)", color: "var(--o-muted)" }}>
                          <Pencil className="w-3 h-3" />Edit info
                        </button>
                      )}
                    </div>

                    {/* Tags */}
                    <div className="mb-3">
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] mb-2" style={{ color: "var(--o-faint)" }}>
                        <Tag className="w-3 h-3 inline mr-1" style={{ color: "var(--o-accent)" }} />Labels
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {tags.map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                            style={{ background: "rgba(197,178,122,0.15)", color: "var(--o-accent-text)", border: "1px solid rgba(197,178,122,0.3)" }}>
                            {tag}
                            <button onClick={() => removeTag(c.email, tag)} disabled={savingTags}
                              className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity">
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        <div className="flex items-center gap-1">
                          <input value={tagInput} onChange={(e) => setTagInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(c.email); } }}
                            placeholder="Add label…"
                            className="text-[11px] rounded-full px-2.5 py-1 border outline-none w-28"
                            style={{ borderColor: "rgba(0,0,0,0.1)", background: "var(--o-surface)" }} />
                          <button onClick={() => addTag(c.email)} disabled={!tagInput.trim() || savingTags}
                            className="p-1 rounded-full disabled:opacity-40"
                            style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>
                            {savingTags ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {detailLoading ? (
                      <div className="flex items-center gap-2 text-sm py-3" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading history…</div>
                    ) : detail && detail.email.toLowerCase() === c.email.toLowerCase() ? (
                      <div className="space-y-4">
                        {detail.orders.length > 0 && (
                          <HistoryBlock title="Orders">
                            {detail.orders.map((o) => (
                              <Item key={`o${o.id}`} tag={o.reference} status={o.status} date={o.created_at} text={`${money(o.currency, o.total)} · ${o.payment_status}`} />
                            ))}
                          </HistoryBlock>
                        )}

                        {/* Conversation thread */}
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.1em] mb-2" style={{ color: "var(--o-faint)" }}>Conversation</p>
                          {(() => {
                            const thread: ThreadItem[] = [
                              ...detail.enquiries.map((e) => ({ key: `e${e.id}`, direction: "in" as const, label: e.product_category ?? "Enquiry", text: e.message, date: e.created_at })),
                              ...detail.messages.map((m)  => ({ key: `m${m.id}`, direction: "in" as const, label: m.subject || "Message",  text: m.message, date: m.created_at })),
                              ...detail.communications.map((cm) => ({
                                key: `c${cm.id}`,
                                direction: cm.direction === "outbound" ? "out" as const : "in" as const,
                                label: cm.subject || (cm.direction === "outbound" ? "Reply" : "Customer reply"),
                                text: cm.body, date: cm.created_at, sender: cm.sender?.name,
                                channel: cm.channel, communicationId: cm.id, attachments: cm.attachments,
                              })),
                            ].sort((a, b) => a.date.localeCompare(b.date));

                            return thread.length > 0 ? (
                              <div className="space-y-1.5 mb-3">
                                {thread.map((t) => <ThreadBubble key={t.key} item={t} />)}
                              </div>
                            ) : (
                              <p className="text-xs mb-3" style={{ color: "var(--o-faint)" }}>No messages yet.</p>
                            );
                          })()}

                          {/* Reply composer */}
                          <div className="rounded-xl border p-3" style={{ borderColor: "rgba(0,0,0,0.08)", background: "var(--o-surface-2)" }}>
                            {/* Sending-as identity strip */}
                            {me && (
                              <div className="flex items-center gap-2 mb-2.5">
                                <span className="flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold shrink-0"
                                  style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>
                                  {me.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                                </span>
                                <span className="text-[11px]" style={{ color: "var(--o-faint)" }}>Sending as <strong style={{ color: "var(--o-text-2)" }}>{me.name}</strong></span>
                              </div>
                            )}

                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              {/* Template picker */}
                              {templates.length > 0 && (
                                <div className="relative">
                                  <button onClick={() => setTemplateOpen((o) => !o)}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
                                    style={{ background: "var(--o-surface)", border: "1px solid rgba(0,0,0,0.1)", color: "var(--o-text-2)" }}>
                                    Use template <ChevronDown className={`w-3 h-3 transition-transform ${templateOpen ? "rotate-180" : ""}`} />
                                  </button>
                                  {templateOpen && (
                                    <div className="absolute left-0 top-full mt-1 z-20 rounded-xl border shadow-lg overflow-hidden w-72"
                                      style={{ background: "var(--o-surface)", borderColor: "rgba(0,0,0,0.08)" }}>
                                      {templates.map((t) => (
                                        <button key={t.id} onClick={() => applyTemplate(t)}
                                          className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors border-b last:border-0"
                                          style={{ borderColor: "rgba(0,0,0,0.05)" }}>
                                          <p className="text-xs font-semibold" style={{ color: "var(--o-text)" }}>{t.name}</p>
                                          <p className="text-[11px] truncate" style={{ color: "var(--o-faint)" }}>{t.subject}</p>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* CC picker */}
                              <div className="relative">
                                <button onClick={() => setCcPickerOpen((o) => !o)}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
                                  style={{ background: "var(--o-surface)", border: "1px solid rgba(0,0,0,0.1)", color: "var(--o-text-2)" }}>
                                  <Users className="w-3 h-3" />CC{ccList.length > 0 ? ` (${ccList.length})` : ""}
                                  <ChevronDown className={`w-3 h-3 transition-transform ${ccPickerOpen ? "rotate-180" : ""}`} />
                                </button>
                                {ccPickerOpen && (
                                  <div className="absolute left-0 top-full mt-1 z-20 rounded-xl border shadow-lg overflow-hidden w-64"
                                    style={{ background: "var(--o-surface)", borderColor: "rgba(0,0,0,0.08)" }}>
                                    <button onClick={() => toggleCc("support@vitorra.org")}
                                      className="w-full flex items-center justify-between text-left px-3.5 py-2 hover:bg-black/[0.03] transition-colors border-b"
                                      style={{ borderColor: "rgba(0,0,0,0.05)" }}>
                                      <span className="text-xs font-semibold" style={{ color: "var(--o-text)" }}>Support inbox</span>
                                      {ccList.includes("support@vitorra.org") && <span style={{ color: "var(--o-accent)" }}>✓</span>}
                                    </button>
                                    {assignees.filter((a) => a.email).map((a) => (
                                      <button key={a.id} onClick={() => toggleCc(a.email)}
                                        className="w-full flex items-center justify-between text-left px-3.5 py-2 hover:bg-black/[0.03] transition-colors border-b last:border-0"
                                        style={{ borderColor: "rgba(0,0,0,0.05)" }}>
                                        <span className="text-xs" style={{ color: "var(--o-text)" }}>{a.name}</span>
                                        {ccList.includes(a.email) && <span style={{ color: "var(--o-accent)" }}>✓</span>}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            {ccList.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {ccList.map((cc) => (
                                  <span key={cc} className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                                    style={{ background: "rgba(197,178,122,0.14)", color: "var(--o-accent-text)" }}>
                                    {cc}
                                    <button onClick={() => toggleCc(cc)}><X className="w-2.5 h-2.5" /></button>
                                  </span>
                                ))}
                              </div>
                            )}

                            <input value={replySubject} onChange={(e) => setReplySubject(e.target.value)}
                              placeholder="Subject (optional)"
                              className="w-full text-sm rounded-lg px-3 py-1.5 border mb-2 outline-none"
                              style={{ borderColor: "rgba(0,0,0,0.1)", background: "var(--o-surface)" }} />
                            <textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)}
                              placeholder={`Reply to ${c.name || c.email}…`}
                              className="w-full text-sm rounded-lg px-3 py-2 border min-h-20 outline-none"
                              style={{ borderColor: "rgba(0,0,0,0.1)", background: "var(--o-surface)" }} />

                            {me?.email_signature && (
                              <div className="mt-1.5 px-1">
                                <p className="text-[10px] uppercase tracking-wide font-semibold mb-0.5" style={{ color: "var(--o-faint)" }}>Signature (appended automatically)</p>
                                <div
                                  className="text-[11px] [&_img]:max-w-[160px] [&_img]:h-auto"
                                  style={{ color: "var(--o-faint)" }}
                                  dangerouslySetInnerHTML={{ __html: me.email_signature }}
                                />
                              </div>
                            )}

                            {attachFiles.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {attachFiles.map((f, i) => (
                                  <span key={i} className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                                    style={{ background: "rgba(0,0,0,0.04)", color: "var(--o-text-2)" }}>
                                    <Paperclip className="w-2.5 h-2.5" />{f.name}
                                    <button onClick={() => setAttachFiles((fs) => fs.filter((_, idx) => idx !== i))}><X className="w-2.5 h-2.5" /></button>
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-2">
                              <input ref={fileRef} type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="hidden"
                                onChange={(e) => setAttachFiles((fs) => [...fs, ...Array.from(e.target.files ?? [])])} />
                              <button onClick={() => fileRef.current?.click()}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
                                style={{ background: "var(--o-surface)", border: "1px solid rgba(0,0,0,0.1)", color: "var(--o-text-2)" }}>
                                <Paperclip className="w-3.5 h-3.5" />Attach
                              </button>
                              <button onClick={() => sendReply(c.email, c.name)} disabled={sendingReply || !replyBody.trim()}
                                className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-1.5 rounded-full disabled:opacity-50"
                                style={{ background: "var(--o-accent)", color: "var(--o-on-accent)" }}>
                                {sendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}Send reply
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Internal note */}
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: "var(--o-faint)" }}>Internal note</p>
                          <textarea value={note} onChange={(e) => setNote(e.target.value)}
                            placeholder="Private note about this customer…"
                            className="w-full text-sm rounded-xl px-3 py-2 border min-h-16"
                            style={{ borderColor: "rgba(0,0,0,0.12)", background: "var(--o-surface)" }} />
                          <button onClick={() => saveNote(c.email)} disabled={savingNote}
                            className="inline-flex items-center gap-1.5 mt-2 text-sm font-semibold px-3.5 py-1.5 rounded-full"
                            style={{ background: "var(--o-accent)", color: "var(--o-on-accent)", opacity: savingNote ? 0.7 : 1 }}>
                            {savingNote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}Save note
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
              </div>
            </aside>
          </>
        );
      })()}
    </div>
  );
}

function CountChip({ icon: Icon, n }: { icon: typeof Mail; n: number }) {
  return (
    <span className="c-chip" data-plain>
      <Icon className="w-3 h-3" />{n}
    </span>
  );
}

function HistoryBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] mb-2" style={{ color: "var(--o-faint)" }}>{title}</p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function ThreadBubble({ item }: { item: ThreadItem }) {
  const isOut = item.direction === "out";
  return (
    <div className="rounded-xl px-3.5 py-2.5" style={{ background: isOut ? "rgba(197,178,122,0.12)" : "#F8F7F5", borderLeft: isOut ? "3px solid #C5B27A" : "3px solid transparent" }}>
      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: "var(--o-surface)", color: "var(--o-muted)" }}>{item.label}</span>
        <span className="text-[11px]" style={{ color: "var(--o-faint)" }}>
          {isOut ? `Reply${item.sender ? ` · ${item.sender}` : ""}` : "Received"} · {formatDate(item.date)}
        </span>
        {item.channel && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "rgba(0,0,0,0.05)", color: "var(--o-faint)" }}>
            {item.channel === "portal" ? "via portal" : "via email"}
          </span>
        )}
      </div>
      {item.text && (
        item.direction === "in" && item.channel === "portal" ? (
          // Customer portal replies are sanitized HTML (rich paste) — see
          // App\Support\SignatureHtml — safe to render raw.
          <div className="text-xs [&_img]:max-w-[220px] [&_img]:h-auto [&_p]:my-1" style={{ color: "var(--o-text-2)" }}
            dangerouslySetInnerHTML={{ __html: item.text }} />
        ) : (
          <p className="text-xs whitespace-pre-line" style={{ color: "var(--o-text-2)" }}>{item.text}</p>
        )
      )}
      {item.attachments && item.attachments.length > 0 && item.communicationId && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {item.attachments.map((a) => (
            <button key={a.index}
              onClick={() => downloadFile(`/admin/communications/${item.communicationId}/attachments/${a.index}`, a.name)}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={{ background: "var(--o-surface)", color: "var(--o-accent-text)", border: "1px solid rgba(197,178,122,0.3)" }}>
              <Paperclip className="w-2.5 h-2.5" />{a.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Item({ tag, status, date, text }: { tag: string; status: string; date: string; text: string }) {
  return (
    <div className="rounded-xl px-3.5 py-2.5" style={{ background: "var(--o-surface-2)" }}>
      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ background: "var(--o-surface)", color: "var(--o-muted)" }}>{tag}</span>
        <span className="text-[11px]" style={{ color: "var(--o-faint)" }}>{status.replace(/_/g, " ")} · {formatDate(date)}</span>
      </div>
      {text && <p className="text-xs line-clamp-2" style={{ color: "var(--o-text-2)" }}>{text}</p>}
    </div>
  );
}
