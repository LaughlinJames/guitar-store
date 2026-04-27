import { useEffect, useState } from "react";
import { apiJson, ApiError } from "../lib/api";
import type { InvRow, StoreRow } from "../types";

export function InventoryPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [rows, setRows] = useState<InvRow[]>([]);
  const [storeId, setStoreId] = useState("");
  const [sku, setSku] = useState("");
  const [qty, setQty] = useState(1);
  const [change, setChange] = useState(-1);
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const [s, i] = await Promise.all([apiJson<{ stores: StoreRow[] }>("/api/stores"), apiJson<{ inventory: InvRow[] }>("/api/inventory")]);
    setStores(s.stores);
    setRows(i.inventory);
    if (s.stores.length && !storeId) {
      setStoreId(s.stores[0]!._id);
    }
  }

  useEffect(() => {
    setLoading(true);
    setErr(null);
    refresh()
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!storeId) return;
    apiJson<{ inventory: InvRow[] }>(`/api/inventory?storeId=${encodeURIComponent(storeId)}`)
      .then((d) => setRows(d.inventory))
      .catch(() => {});
  }, [storeId]);

  async function receive() {
    setMsg(null);
    setErr(null);
    if (!storeId || !sku.trim()) {
      setErr("Pick a store and enter a SKU.");
      return;
    }
    try {
      await apiJson("/api/inventory/receive", {
        method: "POST",
        body: JSON.stringify({ sku: sku.toUpperCase(), storeId, quantity: qty, notes: notes || undefined }),
      });
      setMsg("Received. Event logged.");
      setSku("");
      setNotes("");
      await refresh();
    } catch (e) {
      if (e instanceof ApiError) setErr(e.message);
      else if (e instanceof Error) setErr(e.message);
    }
  }

  async function adjust() {
    setMsg(null);
    setErr(null);
    if (!storeId || !sku.trim()) {
      setErr("Pick a store and enter a SKU.");
      return;
    }
    try {
      await apiJson("/api/inventory/adjust", {
        method: "POST",
        body: JSON.stringify({ sku: sku.toUpperCase(), storeId, quantityChange: change, notes: notes || undefined }),
      });
      setMsg("Adjusted. Event logged.");
      setNotes("");
      await refresh();
    } catch (e) {
      if (e instanceof ApiError) setErr(e.message);
      else if (e instanceof Error) setErr(e.message);
    }
  }

  if (loading) {
    return <p className="text-slate-500">Loading…</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Inventory</h1>
      <p className="text-slate-400">View stock by store. Receiving and adjustments write to `inventory_events`.</p>
      {err && <p className="rounded border border-red-800 bg-red-950/40 p-2 text-sm text-red-200">{err}</p>}
      {msg && <p className="rounded border border-emerald-800 bg-emerald-950/30 p-2 text-sm text-emerald-200">{msg}</p>}

      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Store</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          >
            {stores.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">SKU</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={sku}
            onChange={(e) => setSku(e.target.value.toUpperCase())}
            placeholder="e.g. TAY-214CE-..."
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Receive quantity (positive)</span>
          <input
            type="number"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            min={1}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Adjust quantity change (negative removes)</span>
          <input
            type="number"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={change}
            onChange={(e) => setChange(Number(e.target.value) || 0)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-slate-400">Notes (optional)</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Damage in shipment, count correction, …"
          />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button
            type="button"
            onClick={receive}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950 hover:bg-amber-400"
          >
            Receive
          </button>
          <button
            type="button"
            onClick={adjust}
            className="rounded-lg border border-amber-700 px-4 py-2 text-sm text-amber-200 hover:bg-amber-950/40"
          >
            Apply adjustment
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-slate-500">
              <th className="p-2">SKU</th>
              <th className="p-2">Store</th>
              <th className="p-2">On hand</th>
              <th className="p-2">Reserved</th>
              <th className="p-2">Reorder</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = typeof r.storeId === "object" ? r.storeId : { name: "?", code: "?" };
              return (
                <tr key={r._id} className="border-b border-slate-800/60">
                  <td className="p-2 font-mono text-slate-200">{r.sku}</td>
                  <td className="p-2 text-slate-300">
                    {st.name} <span className="text-slate-500">({st.code})</span>
                  </td>
                  <td className="p-2">{r.quantityOnHand}</td>
                  <td className="p-2">{r.quantityReserved}</td>
                  <td className="p-2">{r.reorderPoint}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
