import { Router } from "express";
import { Product } from "../models/Product.js";
import { getConnectionState } from "../config/database.js";
import { httpError } from "../middleware/errorHandler.js";
import {
  assertProductCreateBody,
  assertProductUpdateBody,
  normalizeIncludedItems,
  normalizeTags,
} from "../validation/product.js";

export const productsRouter = Router();

function requireDb() {
  if (getConnectionState() !== "connected") {
    throw httpError(503, "Database not connected.");
  }
}

function parseListParam(v: unknown): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  return String(v);
}

type FilterQuery = Record<string, unknown>;

productsRouter.get("/", async (req, res, next) => {
  try {
    requireDb();
    const { q, type, category, conditionStatus, status, tag, brand, limit } = req.query;

    const filter: FilterQuery = {};
    if (type) filter.type = String(type);
    if (category) filter.category = String(category).toLowerCase();
    if (status) filter.status = String(status);
    if (conditionStatus) {
      filter["condition.status"] = String(conditionStatus);
    }
    if (brand) {
      filter.brand = new RegExp(escapeRegExp(String(brand)), "i");
    }
    if (tag) {
      filter.tags = String(tag).toLowerCase();
    }

    const qText = parseListParam(q);
    const maxPageWithQ = limit ? Math.min(500, Math.max(1, Number(limit))) : 200;
    const maxPageNoQ = limit ? Math.min(1000, Math.max(1, Number(limit))) : 500;

    // UPCs and many SKUs do not match $text search well; try exact upc/sku first
    if (qText) {
      const exact = qText.trim();
      const upperSku = exact.toUpperCase();
      const digits = exact.replace(/\D/g, "");
      const upcValues = Array.from(new Set([exact, digits].filter((s) => s.length > 0)));
      const orClauses: FilterQuery[] = upcValues.map((u) => ({ upc: u }));
      orClauses.push({ sku: upperSku });
      const codeOr: FilterQuery = { $or: orClauses };
      const withCode: FilterQuery =
        Object.keys(filter).length === 0 ? codeOr : { $and: [filter, codeOr] };
      const exactCount = await Product.countDocuments(withCode);
      if (exactCount > 0) {
        const products = await Product.find(withCode).limit(maxPageWithQ).lean().exec();
        res.json({
          count: exactCount,
          returned: products.length,
          limit: maxPageWithQ,
          products,
        });
        return;
      }
    }

    let query: FilterQuery;
    let maxPage: number;
    if (qText) {
      const and: FilterQuery[] = [{ $text: { $search: qText } }, filter];
      query = { $and: and.filter((x) => Object.keys(x).length > 0) };
      maxPage = maxPageWithQ;
    } else if (Object.keys(filter).length === 0) {
      query = {};
      maxPage = maxPageNoQ;
    } else {
      query = filter;
      maxPage = maxPageWithQ;
    }

    const [count, products] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query).limit(maxPage).lean().exec(),
    ]);
    // `count` = total document count matching the same filters (not capped by limit)
    res.json({ count, returned: products.length, limit: maxPage, products });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/:sku", async (req, res, next) => {
  try {
    requireDb();
    const sku = decodeURIComponent(String(req.params.sku)).toUpperCase();
    const product = await Product.findOne({ sku }).lean().exec();
    if (!product) {
      res.status(404).json({ error: "Product not found.", sku });
      return;
    }
    res.json(product);
  } catch (err) {
    next(err);
  }
});

productsRouter.post("/", async (req, res, next) => {
  try {
    requireDb();
    const raw = assertProductCreateBody(req.body);
    const tags = normalizeTags(raw.tags as string[] | undefined);
    const includedItems = normalizeIncludedItems((raw as { includedItems?: unknown[] }).includedItems);
    const doc = {
      sku: String(raw.sku).toUpperCase().trim(),
      upc: raw.upc,
      name: String(raw.name).trim(),
      brand: String(raw.brand).trim(),
      model: String(raw.model).trim(),
      type: raw.type,
      category: String(raw.category).toLowerCase().trim(),
      subcategory: String(raw.subcategory).toLowerCase().trim(),
      condition: raw.condition,
      includedItems,
      price: {
        list: (raw as { price: { list: number } }).price.list,
        sale: (raw as { price: { sale: number } }).price.sale,
        currency: String((raw as { price: { currency?: string } }).price.currency ?? "USD")
          .toUpperCase()
          .trim(),
      },
      specs: (raw as { specs?: Record<string, unknown> }).specs && typeof (raw as { specs?: unknown }).specs === "object"
        ? (raw as { specs: Record<string, unknown> }).specs
        : {},
      tags,
      status: raw.status,
    };

    const product = await Product.create(doc);
    res.status(201).json(product.toObject());
  } catch (err) {
    next(err);
  }
});

productsRouter.put("/:sku", async (req, res, next) => {
  try {
    requireDb();
    const skuParam = decodeURIComponent(String(req.params.sku)).toUpperCase();
    const body = assertProductUpdateBody(req.body);
    if (body.sku !== undefined && String(body.sku).toUpperCase() !== skuParam) {
      throw httpError(400, "Body sku must match the URL, or omit sku in body.");
    }

    const update: Record<string, unknown> = { ...body };
    if (body.tags) update.tags = normalizeTags(body.tags as string[]);
    if (body.includedItems) update.includedItems = normalizeIncludedItems(body.includedItems as never[]);
    if (update.sku) update.sku = String(update.sku).toUpperCase().trim();
    if (update.category) update.category = String(update.category).toLowerCase().trim();
    if (update.subcategory) update.subcategory = String(update.subcategory).toLowerCase().trim();
    delete (update as { _id?: unknown })._id;

    const product = await Product.findOneAndUpdate(
      { sku: skuParam },
      { $set: update as never },
      { new: true, runValidators: true }
    )
      .lean()
      .exec();
    if (!product) {
      res.status(404).json({ error: "Product not found.", sku: skuParam });
      return;
    }
    res.json(product);
  } catch (err) {
    next(err);
  }
});

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
