import mongoose, { Schema, type Document } from "mongoose";

export interface IStore extends Document {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  createdAt: Date;
  updatedAt: Date;
}

const storeSchema = new Schema<IStore>(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: String },
    phone: { type: String },
  },
  { timestamps: true, collection: "stores" }
);

storeSchema.index({ code: 1 });

export const Store =
  (mongoose.models.Store as mongoose.Model<IStore>) ||
  mongoose.model<IStore>("Store", storeSchema);
