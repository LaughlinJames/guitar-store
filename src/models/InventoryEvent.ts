import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

const EVENT_TYPES = ["received", "sold", "returned", "transferred", "adjusted"] as const;
export type InventoryEventType = (typeof EVENT_TYPES)[number];

export interface IInventoryEvent extends Document {
  sku: string;
  storeId: Types.ObjectId;
  type: InventoryEventType;
  quantityChange: number;
  sourceTransactionId?: string;
  notes?: string;
  createdAt: Date;
}

const inventoryEventSchema = new Schema<IInventoryEvent>(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    storeId: { type: Schema.Types.ObjectId, required: true, ref: "Store" },
    type: { type: String, required: true, enum: EVENT_TYPES },
    quantityChange: { type: Number, required: true },
    sourceTransactionId: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "inventory_events" }
);

inventoryEventSchema.index({ sku: 1, storeId: 1, createdAt: -1 });
inventoryEventSchema.index({ sourceTransactionId: 1 });
inventoryEventSchema.index({ type: 1, createdAt: -1 });
inventoryEventSchema.index({ createdAt: -1 });

export const InventoryEvent: Model<IInventoryEvent> =
  (mongoose.models.InventoryEvent as Model<IInventoryEvent>) ||
  mongoose.model<IInventoryEvent>("InventoryEvent", inventoryEventSchema);

export { EVENT_TYPES };
