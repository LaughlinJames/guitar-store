import { useEffect, useState } from "react";
import { apiJson } from "../lib/api";
import type { InvEventRow, StoreRow } from "../types";

export function EventsPage() {
  const [events, setEvents] = useState<InvEventRow[]>([]);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiJson<{ stores: StoreRow[] }>("/api/stores")
      .then((d) => {
        setStores(d.stores);
        if (d.stores[0]) setStoreId(d.stores[0]!._id);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!storeId) return;
    setLoading(true);
    const q = new URLSearchParams({ storeId, limit: "100" });
    apiJson<{ events: InvEventRow[] }>(`/api/inventory-events?${q.toString()}`)
      .then((d) => setEvents(d.events))
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [storeId]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-white">Inventory events</h1>
      <p className="text-slate-400">Recent movement from the `inventory_events` collection (filtered by store).</p>
      <label className="flex max-w-sm flex-col gap-1 text-sm">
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
      {err && <p className="text-red-300">{err}</p>}
      {loading && <p className="text-slate-500">Loading…</p>}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-slate-500">
              <th className="p-2">When</th>
              <th className="p-2">Type</th>
              <th className="p-2">SKU</th>
              <th className="p-2">Qty Δ</th>
              <th className="p-2">Transaction</th>
              <th className="p-2">Store</th>
              <th className="p-2">Notes</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => {
              const st = typeof ev.storeId === "object" ? ev.storeId : { name: "?" };
              return (
                <tr key={ev._id} className="border-b border-slate-800/60">
                  <td className="p-2 whitespace-nowrap text-slate-400">{new Date(ev.createdAt).toLocaleString()}</td>
                  <td className="p-2 text-slate-200">{ev.type}</td>
                  <td className="p-2 font-mono text-slate-200">{ev.sku}</td>
                  <td className="p-2">{ev.quantityChange}</td>
                  <td className="p-2 text-xs text-slate-500">{ev.sourceTransactionId ?? "—"}</td>
                  <td className="p-2 text-slate-400">{st.name}</td>
                  <td className="p-2 text-slate-500">{ev.notes ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
