export type ProductType = "instrument" | "accessory" | "amplifier" | "pro-audio";
export type ProductStatus = "active" | "inactive" | "discontinued";
export type ConditionStatus = "new" | "used" | "open-box" | "demo";
export type ConditionGrade = "mint" | "excellent" | "good" | "fair" | "poor";

export interface Product {
  _id: string;
  sku: string;
  upc?: string;
  name: string;
  brand: string;
  model: string;
  type: ProductType;
  category: string;
  subcategory: string;
  condition: { status: ConditionStatus; grade: ConditionGrade; notes?: string };
  includedItems: { type: string; description: string; condition: string }[];
  price: { list: number; sale: number; currency: string };
  specs: Record<string, unknown>;
  tags: string[];
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoreRow {
  _id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
}

export interface InvRow {
  _id: string;
  sku: string;
  storeId: { _id: string; name: string; code: string } | string;
  quantityOnHand: number;
  quantityReserved: number;
  reorderPoint: number;
  updatedAt: string;
}

export interface InvEventRow {
  _id: string;
  sku: string;
  type: string;
  quantityChange: number;
  sourceTransactionId?: string;
  notes?: string;
  createdAt: string;
  storeId: { _id: string; name: string; code: string } | string;
}
