import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { apiJson, ApiError } from "../lib/api";
import type { Product, ProductType, ProductStatus, ConditionStatus, ConditionGrade } from "../types";

const TYPES: ProductType[] = ["instrument", "accessory", "amplifier", "pro-audio"];
const STATUSES: ProductStatus[] = ["active", "inactive", "discontinued"];
const CSTAT: ConditionStatus[] = ["new", "used", "open-box", "demo"];
const GRADES: ConditionGrade[] = ["mint", "excellent", "good", "fair", "poor"];

type SpecRow = { key: string; value: string };
type InclRow = { type: string; description: string; condition: string };

function emptyForm() {
  return {
    sku: "",
    upc: "",
    name: "",
    brand: "",
    model: "",
    type: "instrument" as ProductType,
    category: "",
    subcategory: "",
    condition: { status: "new" as ConditionStatus, grade: "mint" as ConditionGrade, notes: "" },
    price: { list: 0, sale: 0, currency: "USD" },
    status: "active" as ProductStatus,
    tagsText: "",
    specs: [] as SpecRow[],
    included: [] as InclRow[],
  };
}

export function ProductFormPage() {
  const { sku: skuParam } = useParams();
  const location = useLocation();
  const isEdit = Boolean(skuParam && location.pathname.endsWith("/edit"));
  const nav = useNavigate();
  const [f, setF] = useState(() => emptyForm());
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isEdit || !skuParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiJson<Product>(`/api/products/${encodeURIComponent(skuParam)}`)
      .then((p) => {
        const tagsText = p.tags.join(", ");
        const specs: SpecRow[] = Object.entries(p.specs || {}).map(([key, v]) => ({
          key,
          value: typeof v === "object" && v !== null ? JSON.stringify(v) : String(v),
        }));
        setF({
          sku: p.sku,
          upc: p.upc ?? "",
          name: p.name,
          brand: p.brand,
          model: p.model,
          type: p.type,
          category: p.category,
          subcategory: p.subcategory,
          condition: {
            status: p.condition.status,
            grade: p.condition.grade,
            notes: p.condition.notes ?? "",
          },
          price: p.price,
          status: p.status,
          tagsText,
          specs,
          included: p.includedItems.map((i) => ({ ...i })),
        });
      })
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [isEdit, skuParam]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
      try {
        const body = buildBodyFromForm(f);
        if (isEdit && skuParam) {
          await apiJson(`/api/products/${encodeURIComponent(skuParam)}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
        void nav(`/products/${encodeURIComponent(body.sku)}`);
      } else {
        await apiJson(`/api/products`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        void nav(`/products/${encodeURIComponent(body.sku)}`);
      }
    } catch (e) {
      if (e instanceof ApiError) setErr(e.message);
      else if (e instanceof Error) setErr(e.message);
      else setErr("Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-slate-500">Loading…</p>;
  }

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold text-white">{isEdit ? "Edit product" : "Add product"}</h1>
      {err && <p className="rounded border border-red-800 bg-red-950/40 p-2 text-sm text-red-200">{err}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="SKU *" value={f.sku} onChange={(v) => setF((s) => ({ ...s, sku: v }))} disabled={isEdit} />
        <Field label="UPC" value={f.upc} onChange={(v) => setF((s) => ({ ...s, upc: v }))} />
        <Field label="Name *" className="sm:col-span-2" value={f.name} onChange={(v) => setF((s) => ({ ...s, name: v }))} />
        <Field label="Brand *" value={f.brand} onChange={(v) => setF((s) => ({ ...s, brand: v }))} />
        <Field label="Model *" value={f.model} onChange={(v) => setF((s) => ({ ...s, model: v }))} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Type *</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={f.type}
            onChange={(e) => setF((s) => ({ ...s, type: e.target.value as ProductType }))}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Status *</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={f.status}
            onChange={(e) => setF((s) => ({ ...s, status: e.target.value as ProductStatus }))}
          >
            {STATUSES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Field label="Category *" value={f.category} onChange={(v) => setF((s) => ({ ...s, category: v }))} />
        <Field label="Subcategory *" value={f.subcategory} onChange={(v) => setF((s) => ({ ...s, subcategory: v }))} />
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 sm:grid-cols-3">
        <h2 className="text-sm font-medium text-slate-300 sm:col-span-3">Condition</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Status</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={f.condition.status}
            onChange={(e) =>
              setF((s) => ({ ...s, condition: { ...s.condition, status: e.target.value as ConditionStatus } }))
            }
          >
            {CSTAT.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Grade</span>
          <select
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={f.condition.grade}
            onChange={(e) => setF((s) => ({ ...s, condition: { ...s.condition, grade: e.target.value as ConditionGrade } }))}
          >
            {GRADES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Notes"
          value={f.condition.notes}
          onChange={(v) => setF((s) => ({ ...s, condition: { ...s.condition, notes: v } }))}
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Field
          label="List price *"
          type="number"
          value={String(f.price.list)}
          onChange={(v) => setF((s) => ({ ...s, price: { ...s.price, list: Number(v) } }))}
        />
        <Field
          label="Sale price *"
          type="number"
          value={String(f.price.sale)}
          onChange={(v) => setF((s) => ({ ...s, price: { ...s.price, sale: Number(v) } }))}
        />
        <Field
          label="Currency"
          value={f.price.currency}
          onChange={(v) => setF((s) => ({ ...s, price: { ...s.price, currency: v } }))}
        />
      </div>

      <div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-400">Tags (comma-separated)</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={f.tagsText}
            onChange={(e) => setF((s) => ({ ...s, tagsText: e.target.value }))}
          />
        </label>
      </div>

      <section>
        <h2 className="text-sm font-medium uppercase text-slate-500">Included items (rows)</h2>
        {f.included.map((row, i) => (
          <div key={i} className="mt-2 grid gap-2 border-t border-slate-800 py-2 sm:grid-cols-4">
            <Field label="Type" value={row.type} onChange={(v) => mutRow(f, setF, i, "type", v)} />
            <Field className="sm:col-span-2" label="Description" value={row.description} onChange={(v) => mutRow(f, setF, i, "description", v)} />
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Cond." value={row.condition} onChange={(v) => mutRow(f, setF, i, "condition", v)} />
              </div>
              <button
                type="button"
                className="mb-0.5 rounded border border-slate-600 px-2 py-1 text-xs text-slate-400"
                onClick={() => setF((s) => ({ ...s, included: s.included.filter((_, j) => j !== i) }))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="mt-2 text-sm text-amber-300 hover:underline"
          onClick={() => setF((s) => ({ ...s, included: [...s.included, { type: "", description: "", condition: "new" }] }))}
        >
          + Add row
        </button>
      </section>

      <section>
        <h2 className="text-sm font-medium uppercase text-slate-500">Specs (dynamic key / value)</h2>
        {f.specs.map((row, i) => (
          <div key={i} className="mt-2 grid gap-2 sm:grid-cols-3">
            <Field
              label="Key"
              value={row.key}
              onChange={(v) => {
                setF((s) => {
                  const next = s.specs.slice();
                  next[i] = { ...next[i], key: v };
                  return { ...s, specs: next };
                });
              }}
            />
            <Field
              className="sm:col-span-2"
              label="Value (number, true/false, or JSON / text)"
              value={row.value}
              onChange={(v) => {
                setF((s) => {
                  const next = s.specs.slice();
                  next[i] = { ...next[i], value: v };
                  return { ...s, specs: next };
                });
              }}
            />
            <div className="sm:col-span-3">
              <button
                type="button"
                className="text-xs text-slate-500"
                onClick={() =>
                  setF((s) => ({
                    ...s,
                    specs: s.specs.filter((_, j) => j !== i),
                  }))
                }
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="mt-2 text-sm text-amber-300 hover:underline"
          onClick={() => setF((s) => ({ ...s, specs: [...s.specs, { key: "", value: "" }] }))}
        >
          + Add spec
        </button>
      </section>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-amber-500 px-4 py-2 font-medium text-amber-950 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <Link to={isEdit && skuParam ? `/products/${encodeURIComponent(skuParam)}` : "/"} className="rounded-lg border border-slate-600 px-4 py-2 text-slate-300">
          Cancel
        </Link>
      </div>
    </form>
  );
}

function mutRow(
  _f: ReturnType<typeof emptyForm>,
  setF: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyForm>>>,
  i: number,
  k: keyof InclRow,
  v: string
) {
  setF((s) => {
    const next = s.included.slice();
    const row = { ...next[i] };
    (row as Record<string, string>)[k] = v;
    next[i] = row;
    return { ...s, included: next };
  });
}

function buildBodyFromForm(f: ReturnType<typeof emptyForm>) {
  const tags = f.tagsText
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const specs: Record<string, unknown> = {};
  for (const row of f.specs) {
    const k = row.key.trim();
    if (!k) continue;
    const raw = row.value.trim();
    if (raw === "true" || raw === "false") {
      specs[k] = raw === "true";
    } else if (raw !== "" && !Number.isNaN(Number(raw)) && String(Number(raw)) === raw) {
      specs[k] = Number(raw);
    } else {
      try {
        specs[k] = JSON.parse(raw) as unknown;
      } catch {
        specs[k] = raw;
      }
    }
  }
  return {
    sku: f.sku,
    upc: f.upc || undefined,
    name: f.name,
    brand: f.brand,
    model: f.model,
    type: f.type,
    category: f.category,
    subcategory: f.subcategory,
    condition: {
      status: f.condition.status,
      grade: f.condition.grade,
      notes: f.condition.notes || undefined,
    },
    includedItems: f.included.filter((i) => i.type || i.description),
    price: f.price,
    specs,
    tags,
    status: f.status,
  };
}

function Field({
  label,
  value,
  onChange,
  className = "",
  type = "text",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="text-slate-400">{label}</span>
      <input
        type={type}
        disabled={disabled}
        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 disabled:opacity-50"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={label.includes("*")}
      />
    </label>
  );
}
