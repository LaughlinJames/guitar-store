import { Router } from "express";
import { randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { Inventory } from "../models/Inventory.js";
import { InventoryEvent } from "../models/InventoryEvent.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { Transaction, type ITransactionItem } from "../models/Transaction.js";
import { getConnectionState } from "../config/database.js";
import { httpError } from "../middleware/errorHandler.js";
import type { InventoryEventType } from "../models/InventoryEvent.js";

export const transactionsRouter = Router();

function requireDb() {
  if (getConnectionState() !== "connected") {
    throw httpError(503, "Database not connected.");
  }
}

type PostBody = {
  storeId: string;
  cashierId: string;
  items: ITransactionItem[];
  subtotal: number;
  tax: number;
  total: number;
  payment: { method: string; last4: string; authorizedAmount: number };
  soldAt?: string;
};

/** POST /api/transactions — records a sale, decrements inventory, writes sold events */
transactionsRouter.post("/", async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    requireDb();
    const body = req.body as PostBody;
    if (!body?.storeId) throw httpError(400, "storeId is required.");
    if (!body?.cashierId) throw httpError(400, "cashierId is required.");
    if (!Array.isArray(body?.items) || body.items.length === 0) {
      throw httpError(400, "items must be a non-empty array.");
    }
    for (const it of body.items) {
      if (!it.sku || !it.name) throw httpError(400, "Each item must have sku and name.");
      if (typeof it.qty !== "number" || it.qty < 1) throw httpError(400, "Each item must have a positive integer qty.");
      if (typeof it.unitPrice !== "number" || it.unitPrice < 0) {
        throw httpError(400, "Each item must have a non-negative unitPrice.");
      }
    }
    if (typeof body.subtotal !== "number" || body.subtotal < 0) {
      throw httpError(400, "subtotal is required and must be a non-negative number.");
    }
    if (typeof body.tax !== "number" || body.tax < 0) {
      throw httpError(400, "tax is required and must be a non-negative number.");
    }
    if (typeof body.total !== "number" || body.total < 0) {
      throw httpError(400, "total is required and must be a non-negative number.");
    }
    if (!body.payment?.method || !body.payment?.last4) {
      throw httpError(400, "payment.method and payment.last4 are required.");
    }
    if (typeof body.payment.authorizedAmount !== "number" || body.payment.authorizedAmount < 0) {
      throw httpError(400, "payment.authorizedAmount is required and must be non-negative.");
    }
    if (!Types.ObjectId.isValid(String(body.storeId))) {
      throw httpError(400, "Invalid storeId.");
    }
    const storeId = new Types.ObjectId(String(body.storeId));
    const store = await Store.findById(storeId).session(session).lean().exec();
    if (!store) throw httpError(404, "Store not found.");

    const skus = body.items.map((i) => String(i.sku).toUpperCase().trim());
    const products = await Product.find({ sku: { $in: skus } })
      .session(session)
      .lean()
      .exec();
    const bySku = new Map(products.map((p) => [p.sku, p]));
    for (const line of body.items) {
      const s = String(line.sku).toUpperCase().trim();
      if (!bySku.has(s)) {
        throw httpError(404, `Product not found for sku: ${s}`);
      }
    }

    const transactionId = `txn-${randomUUID()}`;
    const soldAt = body.soldAt ? new Date(body.soldAt) : new Date();
    if (Number.isNaN(soldAt.getTime())) {
      throw httpError(400, "Invalid soldAt date.");
    }

    await session.withTransaction(async (s) => {
      for (const line of body.items) {
        const sku = String(line.sku).toUpperCase().trim();
        const qty = Math.floor(line.qty);
        const inv = await Inventory.findOne({ sku, storeId }).session(s).exec();
        if (!inv) {
          throw httpError(404, `No inventory for sku ${sku} at this store.`);
        }
        if (inv.quantityOnHand < qty) {
          throw httpError(400, `Not enough stock for ${sku} (on hand: ${inv.quantityOnHand}, requested: ${qty}).`);
        }
        inv.quantityOnHand -= qty;
        await inv.save({ session: s });
        await InventoryEvent.create(
          [
            {
              sku,
              storeId,
              type: "sold" as InventoryEventType,
              quantityChange: -qty,
              sourceTransactionId: transactionId,
              notes: "POS sale",
            },
          ],
          { session: s }
        );
      }

      const discount = (line: ITransactionItem) => (typeof line.discount === "number" ? line.discount : 0);
      const lineTax = (line: ITransactionItem) => (typeof line.tax === "number" ? line.tax : 0);
      const itemsNormal = body.items.map((i) => ({
        sku: String(i.sku).toUpperCase().trim(),
        name: String(i.name).trim(),
        qty: Math.floor(i.qty),
        unitPrice: i.unitPrice,
        discount: discount(i),
        tax: lineTax(i),
      }));

      await Transaction.create(
        [
          {
            transactionId,
            storeId,
            cashierId: String(body.cashierId).trim(),
            soldAt,
            items: itemsNormal,
            subtotal: body.subtotal,
            tax: body.tax,
            total: body.total,
            payment: {
              method: String(body.payment.method).trim(),
              last4: String(body.payment.last4).trim(),
              authorizedAmount: body.payment.authorizedAmount,
            },
          },
        ],
        { session: s }
      );
    });

    const saved = await Transaction.findOne({ transactionId }).lean().exec();
    res.status(201).json({ ok: true, transaction: saved });
  } catch (err) {
    next(err);
  } finally {
    await session.endSession();
  }
});
