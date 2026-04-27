import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IInventory extends Document {
  sku: string;
  storeId: Types.ObjectId;
  quantityOnHand: number;
  quantityReserved: number;
  reorderPoint: number;
  updatedAt: Date;
}

const inventorySchema = new Schema<IInventory>(
  {
    sku: { type: String, required: true, trim: true, uppercase: true, ref: "Product" },
    storeId: { type: Schema.Types.ObjectId, required: true, ref: "Store" },
    quantityOnHand: { type: Number, required: true, default: 0, min: 0 },
    quantityReserved: { type: Number, required: true, default: 0, min: 0 },
    reorderPoint: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: { createdAt: false, updatedAt: true }, collection: "inventory" }
);

inventorySchema.index({ sku: 1, storeId: 1 }, { unique: true });
inventorySchema.index({ storeId: 1 });
inventorySchema.index({ sku: 1 });

export const Inventory: Model<IInventory> =
  (mongoose.models.Inventory as Model<IInventory>) ||
  mongoose.model<IInventory>("Inventory", inventorySchema);
