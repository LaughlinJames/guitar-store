import mongoose, { Schema, type Model, type Types } from "mongoose";

const CONDITION_STATUSES = ["new", "used", "open-box", "demo"] as const;
const CONDITION_GRADES = ["mint", "excellent", "good", "fair", "poor"] as const;
const PRODUCT_TYPES = ["instrument", "accessory", "amplifier", "pro-audio"] as const;
const PRODUCT_STATUSES = ["active", "inactive", "discontinued"] as const;

export type ConditionStatus = (typeof CONDITION_STATUSES)[number];
export type ConditionGrade = (typeof CONDITION_GRADES)[number];
export type ProductType = (typeof PRODUCT_TYPES)[number];
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface IIncludedItem {
  type: string;
  description: string;
  condition: string;
}

/** Plain document shape. Named `IProduct` (not `Document`) because `model` would clash with `Document#model` in TypeScript. */
export interface IProduct {
  _id: Types.ObjectId;
  sku: string;
  upc?: string;
  name: string;
  brand: string;
  model: string;
  type: ProductType;
  category: string;
  subcategory: string;
  condition: {
    status: ConditionStatus;
    grade: ConditionGrade;
    notes?: string;
  };
  includedItems: IIncludedItem[];
  price: {
    list: number;
    sale: number;
    currency: string;
  };
  specs: Record<string, unknown>;
  tags: string[];
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const includedItemSchema = new Schema<IIncludedItem>(
  {
    type: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    condition: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    upc: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: PRODUCT_TYPES,
    },
    category: { type: String, required: true, lowercase: true, trim: true },
    subcategory: { type: String, required: true, lowercase: true, trim: true },
    condition: {
      status: { type: String, required: true, enum: CONDITION_STATUSES },
      grade: { type: String, required: true, enum: CONDITION_GRADES },
      notes: { type: String, trim: true },
    },
    includedItems: { type: [includedItemSchema], default: [] },
    price: {
      list: { type: Number, required: true, min: 0 },
      sale: { type: Number, required: true, min: 0 },
      currency: { type: String, required: true, default: "USD", uppercase: true, trim: true },
    },
    specs: { type: Schema.Types.Mixed, default: {} },
    tags: { type: [String], default: [] },
    status: { type: String, required: true, enum: PRODUCT_STATUSES, default: "active" },
  },
  { timestamps: true, collection: "products" }
);

productSchema.index({ brand: 1 });
productSchema.index({ category: 1 });
productSchema.index({ type: 1 });
productSchema.index({ status: 1 });
productSchema.index({ tags: 1 });
productSchema.index({ "condition.status": 1 });
productSchema.index({ upc: 1 }, { sparse: true });
productSchema.index({
  name: "text",
  brand: "text",
  model: "text",
  sku: "text",
  upc: "text",
  category: "text",
  tags: "text",
});

export const Product: Model<IProduct> =
  (mongoose.models.Product as Model<IProduct>) || mongoose.model<IProduct>("Product", productSchema);

export { PRODUCT_TYPES, PRODUCT_STATUSES, CONDITION_STATUSES, CONDITION_GRADES };
