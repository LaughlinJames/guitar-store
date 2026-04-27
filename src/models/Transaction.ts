import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ITransactionItem {
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
  tax: number;
}

export interface ITransaction extends Document {
  transactionId: string;
  storeId: Types.ObjectId;
  cashierId: string;
  soldAt: Date;
  items: ITransactionItem[];
  subtotal: number;
  tax: number;
  total: number;
  payment: {
    method: string;
    last4: string;
    authorizedAmount: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const lineItemSchema = new Schema<ITransactionItem>(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    tax: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const transactionSchema = new Schema<ITransaction>(
  {
    transactionId: { type: String, required: true, unique: true, trim: true },
    storeId: { type: Schema.Types.ObjectId, required: true, ref: "Store" },
    cashierId: { type: String, required: true, trim: true },
    soldAt: { type: Date, required: true, default: () => new Date() },
    items: { type: [lineItemSchema], required: true, validate: (v: unknown[]) => Array.isArray(v) && v.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    payment: {
      method: { type: String, required: true, trim: true },
      last4: { type: String, required: true, trim: true },
      authorizedAmount: { type: Number, required: true, min: 0 },
    },
  },
  { timestamps: true, collection: "transactions" }
);

transactionSchema.index({ transactionId: 1 }, { unique: true });
transactionSchema.index({ storeId: 1, soldAt: -1 });
transactionSchema.index({ soldAt: -1 });
transactionSchema.index({ cashierId: 1 });

export const Transaction: Model<ITransaction> =
  (mongoose.models.Transaction as Model<ITransaction>) ||
  mongoose.model<ITransaction>("Transaction", transactionSchema);
