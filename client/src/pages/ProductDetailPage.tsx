import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiJson } from "../lib/api";
import type { InvRow, Product } from "../types";

export function ProductDetailPage() {
  const { sku: skuParam } = useParams();
  const sku = skuParam ? decodeURIComponent(skuParam) : "";
  const [p, setP] = useState<Product | null>(null);
  const [inv, setInv] = useState<InvRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sku) return;
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({ sku: sku.toUpperCase() });
    Promise.all([apiJson<Product>(`/api/products/${encodeURIComponent(sku)}`), apiJson<{ inventory: InvRow[] }>(`/api/inventory?${qs.toString()}`)])
      .then(([prod, inData]) => {
        setP(prod);
        setInv(inData.inventory);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [sku]);

  if (!sku) {
    return <p className="text-slate-500">No SKU in URL</p>;
  }
  if (loading) {
    return <p className="text-slate-500">Loading…</p>;
  }
  if (error || !p) {
    return <p className="text-red-300">{error ?? "Not found"}</p>;
  }

  const specEntries = Object.entries(p.specs || {}).filter(
    ([k]) => k && k.length > 0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold text-white">{p.name}</h1>
        <div className="flex gap-2">
          <Link
            to={`/products/${encodeURIComponent(p.sku)}/edit`}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
          >
            Edit
          </Link>
          <Link to="/" className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800">
            Back
          </Link>
        </div>
      </div>
      <p className="text-slate-400">
        {p.brand} · {p.model} · {p.sku} {p.upc && <>· UPC {p.upc}</>}
      </p>
      <p className="text-amber-200/90 text-lg">
        Sale <strong className="text-amber-100">${p.price.sale}</strong>{" "}
        <span className="text-slate-500">list ${p.price.list} {p.price.currency}</span>
      </p>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Type &amp; category</h2>
          <ul className="mt-2 space-y-1 text-slate-200">
            <li>type: {p.type}</li>
            <li>category: {p.category}</li>
            <li>subcategory: {p.subcategory}</li>
            <li>status: {p.status}</li>
            <li>
              condition: {p.condition.status} / {p.condition.grade}
            </li>
            {p.condition.notes && <li>notes: {p.condition.notes}</li>}
          </ul>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Tags</h2>
          <p className="mt-2 flex flex-wrap gap-1">
            {p.tags.map((t) => (
              <span key={t} className="rounded bg-slate-800 px-2 py-0.5 text-sm text-slate-200">
                {t}
              </span>
            ))}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Specs</h2>
        {specEntries.length === 0 ? (
          <p className="mt-2 text-slate-500">No specs on this product.</p>
        ) : (
          <dl className="mt-2 grid gap-1 sm:grid-cols-2">
            {specEntries.map(([k, v]) => (
              <div key={k} className="flex gap-2 text-sm">
                <dt className="text-slate-500 shrink-0">{k}</dt>
                <dd className="text-slate-200">{formatSpecValue(v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Included items</h2>
        {p.includedItems.length === 0 ? (
          <p className="mt-2 text-slate-500">No included items.</p>
        ) : (
          <ul className="mt-2 list-inside list-disc space-y-1 text-slate-200">
            {p.includedItems.map((it, i) => (
              <li key={i}>
                <strong>{it.type}</strong> — {it.description}{" "}
                <span className="text-slate-500">({it.condition})</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Inventory by store</h2>
        {inv.length === 0 ? (
          <p className="mt-2 text-slate-500">No rows yet — receive or seed inventory.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500">
                  <th className="py-1 pr-2">Store</th>
                  <th className="py-1 pr-2">On hand</th>
                  <th className="py-1 pr-2">Reserved</th>
                  <th className="py-1">Reorder</th>
                </tr>
              </thead>
              <tbody>
                {inv.map((row) => {
                  const store = typeof row.storeId === "object" ? row.storeId : { name: "?", code: "?" };
                  return (
                    <tr key={row._id} className="border-b border-slate-800/60">
                      <td className="py-1 pr-2 text-slate-200">
                        {store.name} <span className="text-slate-500">({store.code})</span>
                      </td>
                      <td className="py-1 pr-2">{row.quantityOnHand}</td>
                      <td className="py-1 pr-2">{row.quantityReserved}</td>
                      <td className="py-1">{row.reorderPoint}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function formatSpecValue(v: unknown): string {
  if (typeof v === "object" && v !== null) return JSON.stringify(v);
  return String(v);
}
