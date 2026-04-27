import { Router } from "express";
import { Store } from "../models/Store.js";
import { getConnectionState } from "../config/database.js";
import { httpError } from "../middleware/errorHandler.js";

/**
 * Exposes stores so the POS and inventory UIs can pick a `storeId` (Mongo _id)
 * without hardcoding. Not listed in the original route brief but required for
 * a usable multi-step flow; safe to keep public for this training app.
 */
export const storesRouter = Router();

function requireDb() {
  if (getConnectionState() !== "connected") {
    throw httpError(503, "Database not connected.");
  }
}

storesRouter.get("/", async (_req, res, next) => {
  try {
    requireDb();
    const stores = await Store.find({}).lean().select("name code address phone").sort({ name: 1 }).exec();
    res.json({ count: stores.length, stores });
  } catch (err) {
    next(err);
  }
});
