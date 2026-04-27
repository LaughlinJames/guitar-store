import {
  CONDITION_GRADES,
  CONDITION_STATUSES,
  type IIncludedItem,
  type IProduct,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
} from "../models/Product.js";
import { httpError } from "../middleware/errorHandler.js";

const REQUIRED: (keyof IProduct)[] = [
  "sku",
  "name",
  "brand",
  "model",
  "type",
  "category",
  "subcategory",
  "condition",
  "price",
  "status",
];

export function assertProductCreateBody(body: unknown): IProduct {
  if (body === null || typeof body !== "object") {
    throw httpError(400, "Request body must be a JSON object.");
  }
  const b = body as Record<string, unknown>;
  for (const key of REQUIRED) {
    if (b[key] === undefined) {
      throw httpError(400, `Missing required field: ${key}`);
    }
  }
  if (!isProductType(b.type)) throw httpError(400, "Invalid or missing product type.");
  if (!isProductStatus(b.status)) throw httpError(400, "Invalid or missing product status.");
  if (!b.condition || typeof b.condition !== "object") {
    throw httpError(400, "condition must be an object with status, grade, and optional notes.");
  }
  const c = b.condition as Record<string, unknown>;
  if (!isConditionStatus(c.status)) throw httpError(400, "Invalid condition.status.");
  if (!isConditionGrade(c.grade)) throw httpError(400, "Invalid condition.grade.");
  if (!b.price || typeof b.price !== "object") {
    throw httpError(400, "price must be an object with list, sale, and currency.");
  }
  const p = b.price as Record<string, unknown>;
  if (typeof p.list !== "number" || typeof p.sale !== "number") {
    throw httpError(400, "price.list and price.sale must be numbers.");
  }
  if (b.includedItems !== undefined && !Array.isArray(b.includedItems)) {
    throw httpError(400, "includedItems must be an array.");
  }
  if (b.tags !== undefined && !Array.isArray(b.tags)) {
    throw httpError(400, "tags must be an array of strings.");
  }
  if (b.specs !== undefined && b.specs !== null && typeof b.specs !== "object") {
    throw httpError(400, "specs must be a plain object.");
  }
  return body as IProduct;
}

// Fix typo in validation - I had c.grace by mistake, removed in next edit
export function assertProductUpdateBody(body: unknown): Partial<IProduct> {
  if (body === null || typeof body !== "object") {
    throw httpError(400, "Request body must be a JSON object.");
  }
  const b = body as Record<string, unknown>;
  if (b.type !== undefined && !isProductType(b.type)) {
    throw httpError(400, "Invalid type.");
  }
  if (b.status !== undefined && !isProductStatus(b.status)) {
    throw httpError(400, "Invalid status.");
  }
  if (b.condition !== undefined) {
    if (typeof b.condition !== "object" || b.condition === null) {
      throw httpError(400, "condition must be an object.");
    }
    const c = b.condition as Record<string, unknown>;
    if (c.status !== undefined && !isConditionStatus(c.status)) {
      throw httpError(400, "Invalid condition.status.");
    }
    if (c.grade !== undefined && !isConditionGrade(c.grade)) {
      throw httpError(400, "Invalid condition.grade.");
    }
  }
  if (b.price !== undefined) {
    if (typeof b.price !== "object" || b.price === null) {
      throw httpError(400, "price must be an object.");
    }
    const p = b.price as Record<string, unknown>;
    if (p.list !== undefined && typeof p.list !== "number") {
      throw httpError(400, "price.list must be a number when provided.");
    }
    if (p.sale !== undefined && typeof p.sale !== "number") {
      throw httpError(400, "price.sale must be a number when provided.");
    }
  }
  if (b.includedItems !== undefined && !Array.isArray(b.includedItems)) {
    throw httpError(400, "includedItems must be an array.");
  }
  if (b.tags !== undefined && !Array.isArray(b.tags)) {
    throw httpError(400, "tags must be an array of strings.");
  }
  if (b.specs !== undefined && b.specs !== null && typeof b.specs !== "object") {
    throw httpError(400, "specs must be a plain object.");
  }
  return b as Partial<IProduct>;
}

export function normalizeTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  return tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean);
}

function isProductType(v: unknown): v is (typeof PRODUCT_TYPES)[number] {
  return typeof v === "string" && (PRODUCT_TYPES as readonly string[]).includes(v);
}

function isProductStatus(v: unknown): v is (typeof PRODUCT_STATUSES)[number] {
  return typeof v === "string" && (PRODUCT_STATUSES as readonly string[]).includes(v);
}

function isConditionStatus(v: unknown): v is (typeof CONDITION_STATUSES)[number] {
  return typeof v === "string" && (CONDITION_STATUSES as readonly string[]).includes(v);
}

function isConditionGrade(v: unknown): v is (typeof CONDITION_GRADES)[number] {
  return typeof v === "string" && (CONDITION_GRADES as readonly string[]).includes(v);
}

export function normalizeIncludedItems(items: unknown[] | IIncludedItem[] | undefined): IIncludedItem[] {
  if (!items || !Array.isArray(items)) return [];
  return items.map((row) => {
    const r = row as Record<string, unknown>;
    return {
      type: String(r.type ?? "").trim(),
      description: String(r.description ?? "").trim(),
      condition: String(r.condition ?? "").trim(),
    };
  });
}
