import { Router } from "express";
import mongoose, { Types } from "mongoose";
import { Inventory } from "../models/Inventory.js";
import { InventoryEvent } from "../models/InventoryEvent.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { getConnectionState } from "../config/database.js";
import { httpError } from "../middleware/errorHandler.js";
import type { InventoryEventType } from "../models/InventoryEvent.js";

export const inventoryRouter = Router();

function requireDb() {
  if (getConnectionState() !== "connected") {
    throw httpError(503, "Database not connected.");
  }
}

/** GET /api/inventory — optional: ?sku= & ?storeId= */
inventoryRouter.get("/", async (req, res, next) => {
  try {
    requireDb();
    const { sku, storeId } = req.query;
    const filter: Record<string, unknown> = {};
    if (sku) filter.sku = String(sku).toUpperCase();
    if (storeId) {
      if (!Types.ObjectId.isValid(String(storeId))) {
        throw httpError(400, "Invalid storeId.");
      }
      filter.storeId = new Types.ObjectId(String(storeId));
    }
    const rows = await Inventory.find(filter)
      .populate("storeId", "name code")
      .lean()
      .sort({ sku: 1, storeId: 1 })
      .exec();
    res.json({ count: rows.length, inventory: rows });
  } catch (err) {
    next(err);
  }
});

type ReceiveBody = { sku: string; storeId: string; quantity: number; notes?: string };

/** POST /api/inventory/receive */
inventoryRouter.post("/receive", async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    requireDb();
    const body = req.body as ReceiveBody;
    if (!body?.sku || !body?.storeId || body.quantity === undefined) {
      throw httpError(400, "Required: sku, storeId, quantity.");
    }
    const quantity = Number(body.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw httpError(400, "quantity must be a positive number.");
    }
    if (!Types.ObjectId.isValid(String(body.storeId))) {
      throw httpError(400, "Invalid storeId.");
    }
    const sku = String(body.sku).toUpperCase().trim();
    const storeId = new Types.ObjectId(String(body.storeId));
    const [product, store] = await Promise.all([
      Product.findOne({ sku }).session(session).exec(),
      Store.findById(storeId).session(session).exec(),
    ]);
    if (!product) throw httpError(404, "Product (sku) not found.");
    if (!store) throw httpError(404, "Store not found.");

    await session.withTransaction(async (s) => {
      const inv = await Inventory.findOneAndUpdate(
        { sku, storeId },
        {
          $setOnInsert: { sku, storeId, quantityReserved: 0, reorderPoint: 0 },
          $inc: { quantityOnHand: quantity },
        },
        { new: true, upsert: true, session: s }
      );
      if (!inv) {
        throw new Error("Failed to update inventory");
      }
      await InventoryEvent.create(
        [
          {
            sku,
            storeId,
            type: "received" as InventoryEventType,
            quantityChange: quantity,
            notes: body.notes,
          },
        ],
        { session: s }
      );
    });
    res.status(201).json({ ok: true, message: "Inventory received and event recorded." });
  } catch (err) {
    next(err);
  } finally {
    await session.endSession();
  }
});

type AdjustBody = { sku: string; storeId: string; quantityChange: number; notes?: string };

/** POST /api/inventory/adjust */
inventoryRouter.post("/adjust", async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    requireDb();
    const body = req.body as AdjustBody;
    if (!body?.sku || !body?.storeId || body.quantityChange === undefined) {
      throw httpError(400, "Required: sku, storeId, quantityChange.");
    }
    const change = Number(body.quantityChange);
    if (!Number.isFinite(change) || change === 0) {
      throw httpError(400, "quantityChange must be a non-zero number (positive or negative).");
    }
    if (!Types.ObjectId.isValid(String(body.storeId))) {
      throw httpError(400, "Invalid storeId.");
    }
    const sku = String(body.sku).toUpperCase().trim();
    const storeId = new Types.ObjectId(String(body.storeId));

    const [product, invBefore] = await Promise.all([
      Product.findOne({ sku }).session(session).lean().exec(),
      Inventory.findOne({ sku, storeId }).session(session).lean().exec(),
    ]);
    if (!product) throw httpError(404, "Product (sku) not found.");
    if (!invBefore) {
      throw httpError(404, "No inventory record for this sku and store. Receive stock first or create the row.");
    }
    const newQty = invBefore.quantityOnHand + change;
    if (newQty < 0) {
      throw httpError(400, "Adjustment would set quantityOnHand below zero.");
    }

    await session.withTransaction(async (s) => {
      await Inventory.findOneAndUpdate(
        { sku, storeId },
        { $inc: { quantityOnHand: change } },
        { new: true, session: s }
      );
      await InventoryEvent.create(
        [
          {
            sku,
            storeId,
            type: "adjusted" as InventoryEventType,
            quantityChange: change,
            notes: body.notes,
          },
        ],
        { session: s }
      );
    });
    res.status(201).json({ ok: true, message: "Inventory adjusted and event recorded." });
  } catch (err) {
    next(err);
  } finally {
    await session.endSession();
  }
});
