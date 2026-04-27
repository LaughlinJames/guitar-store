import { useEffect, useMemo, useState } from "react";
import { apiJson, ApiError } from "../lib/api";
import type { Product, StoreRow } from "../types";

type CartLine = { sku: string; name: string; qty: number; unitPrice: number };

export function PosPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState("");
  const [search, setSearch] = useState("");
  const [hits, setHits] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cashierId, setCashierId] = useState("pos-1");
  const [method, setMethod] = useState("card");
  const [last4, setLast4] = useState("4242");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiJson<{ stores: StoreRow[] }>("/api/stores")
      .then((d) => {
        setStores(d.stores);
        if (d.stores[0]) {
          setStoreId(d.stores[0]!._id);
        }
      })
      .catch((e: Error) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      const qs = new URLSearchParams();
      qs.set("q", search);
      void apiJson<{ products: Product[] }>(`/api/products?${qs.toString()}`)
        .then((d) => setHits(d.products.slice(0, 8)))
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const { subtotal, tax, total, lineItemsWithTax } = useMemo(() => {
    const TAX_RATE = 0.08;
    const withTax = cart.map((l) => {
      const lineSub = l.unitPrice * l.qty;
      const lineT = Math.round(lineSub * TAX_RATE * 100) / 100;
      return { line: l, lineSub, lineTax: lineT };
    });
    const sub = withTax.reduce((s, w) => s + w.lineSub, 0);
    const t = Math.round(withTax.reduce((s, w) => s + w.lineTax, 0) * 100) / 100;
    const tot = Math.round((sub + t) * 100) / 100;
    return { subtotal: sub, tax: t, total: tot, lineItemsWithTax: withTax };
  }, [cart]);

  function addToCart(p: Product) {
    setCart((c) => {
      const price = p.price.sale;
      const found = c.find((x) => x.sku === p.sku);
      if (found) {
        return c.map((x) => (x.sku === p.sku ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...c, { sku: p.sku, name: p.name, qty: 1, unitPrice: price }];
    });
  }

  function setQty(sku: string, qty: number) {
    setCart((c) => c.map((l) => (l.sku === sku ? { ...l, qty: Math.max(1, qty) } : l)).filter((l) => l.qty > 0));
  }

  function remove(sku: string) {
    setCart((c) => c.filter((l) => l.sku !== sku));
  }

  async function checkout() {
    setErr(null);
    setOk(null);
    if (!storeId) {
      setErr("Select a store.");
      return;
    }
    if (cart.length === 0) {
      setErr("Cart is empty.");
      return;
    }
    setBusy(true);
    try {
      const sub = subtotal;
      const taxVal = tax;
      const tot = total;
      const items = lineItemsWithTax.map(({ line, lineTax }) => ({
        sku: line.sku,
        name: line.name,
        qty: line.qty,
        unitPrice: line.unitPrice,
        discount: 0,
        tax: lineTax,
      }));
      const res = await apiJson<{ transaction: { transactionId: string } }>("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          storeId,
          cashierId,
          subtotal: sub,
          tax: taxVal,
          total: tot,
          items,
          payment: {
            method,
            last4,
            authorizedAmount: tot,
          },
        }),
      });
      setOk(`Sale complete. Transaction ${res.transaction.transactionId}`);
      setCart([]);
    } catch (e) {
      if (e instanceof ApiError) setErr(e.message);
      else if (e instanceof Error) setErr(e.message);
      else setErr("Checkout failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h1 className="text-2xl font-semibold text-white">Point of sale</h1>
        <p className="mt-1 text-slate-400">Add items, then check out. Stock updates and &quot;sold&quot; events are written in a transaction.</p>
        <label className="mt-4 flex flex-col gap-1 text-sm">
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
        <label className="mt-3 flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Search by name, brand, UPC, or SKU (barcode scanners supported)</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type or scan UPC / SKU"
          />
        </label>
        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-800 p-2">
          {hits.map((p) => (
            <li key={p.sku} className="flex items-center justify-between gap-2 rounded border border-slate-800/60 px-2 py-1">
              <div>
                <p className="text-sm text-white">{p.name}</p>
                <p className="text-xs text-slate-500">
                  {p.sku} — ${p.price.sale}
                </p>
              </div>
              <button
                type="button"
                onClick={() => addToCart(p)}
                className="rounded bg-amber-500 px-2 py-1 text-xs font-medium text-amber-950"
              >
                Add
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <h2 className="text-lg font-medium text-white">Cart</h2>
        {err && <p className="mt-1 text-sm text-red-300">{err}</p>}
        {ok && <p className="mt-1 text-sm text-emerald-300">{ok}</p>}
        {cart.length === 0 && <p className="mt-2 text-slate-500">No items</p>}
        <ul className="mt-2 space-y-2">
          {cart.map((l) => (
            <li key={l.sku} className="flex flex-wrap items-center gap-2 border-b border-slate-800/60 pb-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-slate-200">{l.name}</p>
                <p className="text-xs text-slate-500">{l.sku}</p>
              </div>
              <input
                type="number"
                className="w-16 rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-sm"
                value={l.qty}
                onChange={(e) => setQty(l.sku, Number(e.target.value) || 1)}
                min={1}
              />
              <span className="w-20 text-right text-sm text-amber-200">${(l.unitPrice * l.qty).toFixed(2)}</span>
              <button type="button" className="text-xs text-slate-500" onClick={() => remove(l.sku)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1 text-sm text-slate-300">
          <p>Subtotal: ${subtotal.toFixed(2)}</p>
          <p>Tax (8%): ${tax.toFixed(2)}</p>
          <p className="text-lg text-white">Total: ${total.toFixed(2)}</p>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-400">Cashier</span>
            <input
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1"
              value={cashierId}
              onChange={(e) => setCashierId(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-400">Payment method</span>
            <input
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-400">Last 4 (demo)</span>
            <input
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1"
              value={last4}
              onChange={(e) => setLast4(e.target.value)}
              maxLength={4}
            />
          </label>
        </div>
        <button
          type="button"
          onClick={checkout}
          disabled={busy || cart.length === 0}
          className="mt-4 w-full rounded-lg bg-amber-500 py-2 font-medium text-amber-950 disabled:opacity-50"
        >
          {busy ? "Processing…" : "Complete sale"}
        </button>
      </div>
    </div>
  );
}
