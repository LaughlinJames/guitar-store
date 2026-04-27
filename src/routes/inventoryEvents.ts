import { Router } from "express";
import { Types } from "mongoose";
import { InventoryEvent } from "../models/InventoryEvent.js";
import { getConnectionState } from "../config/database.js";
import { httpError } from "../middleware/errorHandler.js";

export const inventoryEventsRouter = Router();

function requireDb() {
  if (getConnectionState() !== "connected") {
    throw httpError(503, "Database not connected.");
  }
}

/** GET /api/inventory-events — optional: ?sku= & ?storeId= & ?limit= */
inventoryEventsRouter.get("/", async (req, res, next) => {
  try {
    requireDb();
    const { sku, storeId, limit } = req.query;
    const filter: Record<string, unknown> = {};
    if (sku) filter.sku = String(sku).toUpperCase();
    if (storeId) {
      if (!Types.ObjectId.isValid(String(storeId))) {
        throw httpError(400, "Invalid storeId.");
      }
      filter.storeId = new Types.ObjectId(String(storeId));
    }
    const n = limit ? Math.min(1000, Math.max(1, Number(limit))) : 200;
    const events = await InventoryEvent.find(filter)
      .populate("storeId", "name code")
      .lean()
      .sort({ createdAt: -1 })
      .limit(n)
      .exec();
    res.json({ count: events.length, events });
  } catch (err) {
    next(err);
  }
});
