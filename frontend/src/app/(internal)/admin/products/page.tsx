"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, Pencil } from "lucide-react";
import { apiAdmin } from "@/lib/auth";
import { PageHeader, Empty, type Paginated } from "@/components/admin/admin-ui";

/* ─── Website → Products ──────────────────────────────────────────────────────
   The whole catalogue in one compact list: filter by business (with counts),
   search by name, open any row to edit. Shows up to 200 at a time (the
   Varta range alone is over 100 models) with "Show more" beyond that.     */

type Product = {
  id: number; name: string; slug: string; category: string;
  price_ugx: number | null; price_usd: number | null; stock_quantity: number | null;
  is_published: boolean;
};
type ListResponse = Paginated<Product> & { counts?: Record<string, number>; total?: number; last_page?: number; current_page?: number };

const CATS: [string, string][] = [["", "All"], ["FET", "Fuel Eco Tech"], ["VARTA", "Varta"], ["SEAL", "SEAL"], ["COFFEE", "Coffee"], ["LOGISTICS", "Logistics"]];
const PAGE = 200;

const price = (p: Product) =>
  p.price_ugx ? `UGX ${p.price_ugx.toLocaleString("en-US")}` : p.price_usd ? `$${p.price_usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : null;

export default function ProductsAdminPage() {
  const router = useRouter();
  const [list, setList] = useState<Product[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async (nextPage = 1) => {
    try {
      const params = new URLSearchParams({ per_page: String(PAGE), page: String(nextPage) });
      if (cat) params.set("category", cat);
      if (q.trim()) params.set("q", q.trim());
      const res = await apiAdmin<ListResponse>(`/admin/products?${params}`);
      setList((prev) => (nextPage === 1 ? res.data : [...prev, ...res.data]));
      setCounts(res.counts ?? {});
      setTotal(res.total ?? res.data.length);
      setPage(res.current_page ?? nextPage);
      setLastPage(res.last_page ?? 1);
    } catch { if (nextPage === 1) setList([]); }
    finally { setLoading(false); }
  }, [cat, q]);

  // Search waits for a pause in typing.
  useEffect(() => { const t = setTimeout(() => void load(1), q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Products" subtitle="The product catalogue: copy, prices, stock and what shows on the website." />
        <Link href="/admin/products/new" className="c-btn c-btn-primary"><Plus className="h-4 w-4" />New product</Link>
      </div>

      <div className="c-toolbar">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Business">
          {CATS.map(([c, label]) => {
            const n = c ? counts[c] ?? 0 : all;
            if (c && !n) return null;
            return (
              <button key={c || "all"} type="button" role="tab" aria-selected={cat === c} onClick={() => { setLoading(true); setCat(c); }} className="c-tab !py-1.5 !text-[13.5px]">
                {label} <span className="ml-1 tabular-nums opacity-70">{n}</span>
              </button>
            );
          })}
        </div>
        <label className="relative ml-auto min-w-[14rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search products</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or model…" className="c-input w-full !pl-9" />
        </label>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>
      ) : list.length === 0 ? (
        <Empty label={q ? `Nothing matches “${q}”.` : "No products here yet. Add the first one."} />
      ) : (
        <div className="c-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="c-table">
              <thead>
                <tr><th>Product</th><th>Business</th><th className="!text-right">Price</th><th>Stock</th><th>On the website</th><th><span className="sr-only">Edit</span></th></tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} className="c-row" onClick={() => router.push(`/admin/products/${p.id}/edit`)}>
                    <td className="font-medium text-ink">{p.name}</td>
                    <td className="text-ink-muted">{p.category}</td>
                    <td className="text-right tabular-nums">{price(p) ?? <span className="text-ink-muted">Price on quote</span>}</td>
                    <td className="text-ink-muted">{p.stock_quantity != null ? `${p.stock_quantity} in stock` : "Made to order"}</td>
                    <td><span className="c-chip" data-tone={p.is_published ? "ok" : "muted"}>{p.is_published ? "Published" : "Hidden"}</span></td>
                    <td className="text-right">
                      <Link href={`/admin/products/${p.id}/edit`} onClick={(e) => e.stopPropagation()} className="c-btn c-btn-ghost !h-8" aria-label={`Edit ${p.name}`}><Pencil className="h-3.5 w-3.5" />Edit</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[13px] text-ink-muted">
            <span>Showing {list.length} of {total}</span>
            {page < lastPage && <button type="button" onClick={() => void load(page + 1)} className="c-btn !h-8">Show more</button>}
          </div>
        </div>
      )}
    </div>
  );
}
