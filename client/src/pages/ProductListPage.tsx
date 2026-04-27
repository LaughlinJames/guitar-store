import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiJson } from "../lib/api";
import type { Product } from "../types";

export function ProductListPage() {
  const [sp, setSp] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [returnedCount, setReturnedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const q = sp.get("q") ?? "";
  const type = sp.get("type") ?? "";
  const category = sp.get("category") ?? "";
  const conditionStatus = sp.get("conditionStatus") ?? "";
  const status = sp.get("status") ?? "";
  const tag = sp.get("tag") ?? "";

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type) params.set("type", type);
    if (category) params.set("category", category);
    if (conditionStatus) params.set("conditionStatus", conditionStatus);
    if (status) params.set("status", status);
    if (tag) params.set("tag", tag);
    const qs = params.toString();
    apiJson<{ count: number; returned?: number; products: Product[] }>(`/api/products${qs ? `?${qs}` : ""}`)
      .then((d) => {
        setProducts(d.products);
        setMatchCount(typeof d.count === "number" ? d.count : d.products.length);
        setReturnedCount(typeof d.returned === "number" ? d.returned : d.products.length);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [q, type, category, conditionStatus, status, tag]);

  function setField(key: string, value: string) {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next, { replace: true });
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white">Product catalog</h1>
      <p className="text-slate-400">Search and filter. SKUs, brands, and tags are included in the MongoDB text index.</p>

      <form
        key={sp.toString()}
        className="grid gap-2 rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const next = new URLSearchParams();
          for (const [k, v] of fd.entries()) {
            if (typeof v === "string" && v.trim()) next.set(k, v.trim());
          }
          setSp(next, { replace: true });
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Search (name, brand, model, sku, category, tags)</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="q"
            defaultValue={q}
            placeholder="e.g. Taylor, guitar, 214ce"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Type</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="type"
            value={type}
            onChange={(e) => setField("type", e.target.value)}
          >
            <option value="">Any</option>
            <option value="instrument">instrument</option>
            <option value="accessory">accessory</option>
            <option value="amplifier">amplifier</option>
            <option value="pro-audio">pro-audio</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Category</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="category"
            defaultValue={category}
            placeholder="guitars, drums, …"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Condition</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="conditionStatus"
            value={conditionStatus}
            onChange={(e) => setField("conditionStatus", e.target.value)}
          >
            <option value="">Any</option>
            <option value="new">new</option>
            <option value="used">used</option>
            <option value="open-box">open-box</option>
            <option value="demo">demo</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Status</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="status"
            value={status}
            onChange={(e) => setField("status", e.target.value)}
          >
            <option value="">Any</option>
            <option value="active">active</option>
            <option value="inactive">inactive</option>
            <option value="discontinued">discontinued</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Tag (exact)</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            name="tag"
            defaultValue={tag}
            placeholder="e.g. fender"
          />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button
            type="submit"
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950 hover:bg-amber-400"
          >
            Apply
          </button>
        </div>
      </form>

      {error && <p className="rounded-lg border border-red-800 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
      {loading && <p className="text-slate-500">Loading…</p>}
      {!loading && !error && matchCount !== null && (
        <div className="space-y-1">
          <p className="text-slate-300">
            <span className="text-lg font-semibold text-amber-100 tabular-nums">{matchCount.toLocaleString()}</span>{" "}
            {matchCount === 1 ? "product matches" : "products match"} your filters
          </p>
          {returnedCount !== null && matchCount > returnedCount ? (
            <p className="text-sm text-slate-500">
              Showing the first {returnedCount.toLocaleString()} in the grid; all {matchCount.toLocaleString()} are
              included in the count above.
            </p>
          ) : null}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {products.map((p) => (
          <Link
            key={p.sku}
            to={`/products/${encodeURIComponent(p.sku)}`}
            className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-left transition hover:border-amber-800/50"
          >
            <p className="text-xs text-slate-500">{p.sku}</p>
            <h2 className="text-base font-medium text-white">{p.name}</h2>
            <p className="text-sm text-slate-400">
              {p.brand} — {p.model}
            </p>
            <p className="mt-1 text-sm text-amber-200/90">
              Sale ${p.price.sale} <span className="text-slate-500">(list ${p.price.list})</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {p.tags.slice(0, 4).map((t) => (
                <span key={t} className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  {t}
                </span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
