"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { apiAdmin } from "@/lib/auth";
import { PageHeader, formatDate, Empty, type Paginated } from "@/components/admin/admin-ui";

/* Customer reviews (planning/12 §4): approve or reject each one. The website
   shows approved reviews only once there are at least 5, low ratings included. */

type Review = {
  id: number; rating: number; comment: string | null; display_name: string; town: string | null;
  product_category: string; status: "pending" | "approved" | "rejected"; created_at: string;
  order?: { reference: string; customer_name: string } | null;
};

export default function ReviewsPage() {
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "">("pending");
  const [list, setList] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiAdmin<Paginated<Review>>(`/admin/reviews?per_page=200${filter ? `&status=${filter}` : ""}`);
      setList(res.data);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  const set = async (id: number, status: Review["status"]) => {
    setList((l) => l.map((r) => (r.id === id ? { ...r, status } : r)));
    await apiAdmin(`/admin/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    if (filter) setList((l) => l.filter((r) => r.id !== id));
  };

  return (
    <div>
      <PageHeader title="Reviews" subtitle="Approve real customer reviews. The website shows them once 5 are approved." />
      <div className="flex flex-wrap gap-2 mb-5">
        {(["pending", "approved", "rejected", ""] as const).map((s) => (
          <button key={s || "all"} type="button" onClick={() => setFilter(s)} className="text-xs font-semibold px-3 py-1.5 rounded-full capitalize"
            style={{ background: filter === s ? "var(--o-brand)" : "var(--o-surface-2)", color: filter === s ? "var(--o-on-brand)" : "var(--o-muted)" }}>
            {s || "All"}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-sm" style={{ color: "var(--o-muted)" }}><Loader2 className="w-4 h-4 animate-spin" />Loading…</div>
      ) : list.length === 0 ? (
        <Empty label="No reviews here yet. Customers are asked for one when an order is marked delivered." />
      ) : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id} className="rounded-lg border p-4" style={{ borderColor: "var(--o-line)", background: "var(--o-surface)" }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex gap-0.5" aria-label={`${r.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="w-4 h-4" style={{ color: "var(--o-accent)" }} fill={n <= r.rating ? "currentColor" : "none"} />)}
                </span>
                <span className="text-xs" style={{ color: "var(--o-muted)" }}>{r.product_category} · {r.order?.reference ?? "—"} · {formatDate(r.created_at)}</span>
              </div>
              {r.comment && <p className="text-sm mt-2" style={{ color: "var(--o-text)" }}>{r.comment}</p>}
              <p className="text-xs mt-2" style={{ color: "var(--o-muted)" }}>Published as: {r.display_name}{r.town ? `, ${r.town}` : ""} (customer: {r.order?.customer_name ?? "—"})</p>
              <div className="flex gap-2 mt-3">
                {(["approved", "rejected"] as const).map((s) => (
                  <button key={s} type="button" onClick={() => set(r.id, s)} disabled={r.status === s} className="text-xs font-semibold px-3 py-1.5 rounded border capitalize disabled:opacity-50"
                    style={{ borderColor: "var(--o-line)", color: "var(--o-text)" }}>
                    {s === "approved" ? "Approve" : "Reject"}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
