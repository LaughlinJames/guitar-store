import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";
import { Product } from "./models/Product.js";
import { Store } from "./models/Store.js";
import { Customer } from "./models/Customer.js";
import { Inventory } from "./models/Inventory.js";
import { InventoryEvent } from "./models/InventoryEvent.js";
import { Transaction } from "./models/Transaction.js";
import type { ProductType } from "./models/Product.js";

const URI = process.env.MONGODB_URI;
if (!URI) {
  console.error("Set MONGODB_URI in .env");
  process.exit(1);
}

const MAX_SEED = 100_000;
const defaultCount = 5_000;
const raw = process.env.SEED_PRODUCT_COUNT;
const SEED_COUNT = raw !== undefined && raw !== "" ? Number(raw) : defaultCount;

if (!Number.isInteger(SEED_COUNT) || SEED_COUNT < 1 || SEED_COUNT > MAX_SEED) {
  console.error(`SEED_PRODUCT_COUNT must be an integer 1..${MAX_SEED} (or omit for ${defaultCount}).`);
  process.exit(1);
}

const BATCH = 1_000;

const CONDITION_TUPLES: Array<["new" | "used" | "open-box" | "demo", "mint" | "excellent" | "good" | "fair" | "poor"]> = [
  ["new", "mint"],
  ["new", "excellent"],
  ["used", "excellent"],
  ["used", "good"],
  ["open-box", "excellent"],
  ["demo", "good"],
  ["new", "mint"],
  ["used", "fair"],
];

/**
 * `category` is the top-level store taxonomy. Each template has its own `brands` so we never
 * assign a keyboard maker to a guitar line (etc.).
 */
type CTemplate = {
  category: string;
  subcategory: string;
  type: ProductType;
  label: string;
  tags: string[];
  baseList: number;
  spec: (i: number) => Record<string, unknown>;
  /** Brands that plausibly sell this product type (picks a row by product index) */
  brands: readonly string[];
};

const TEMPLATES: CTemplate[] = [
  { category: "guitars", subcategory: "acoustic-guitars", type: "instrument", label: "acoustic", tags: ["guitar", "acoustic", "string"], baseList: 800, spec: (i) => ({ bodyShape: ["Dreadnought", "Concert", "OM", "GA"][i % 4], strings: 6, topWood: "spruce" }), brands: ["Taylor", "Martin", "Gibson", "Yamaha", "Seagull", "Breedlove", "Guild", "Fender", "Takamine", "Alvarez"] },
  { category: "guitars", subcategory: "acoustic-electric-guitars", type: "instrument", label: "acoustic-electric", tags: ["guitar", "acoustic", "electro", "preamp"], baseList: 1200, spec: (i) => ({ bodyShape: "GA", piezo: true, strings: 6 }), brands: ["Taylor", "Gibson", "Yamaha", "Martin", "Fender", "PRS", "Ibanez", "Epiphone", "Guild"] },
  { category: "guitars", subcategory: "electric-guitars", type: "instrument", label: "electric", tags: ["guitar", "electric", "solid-body"], baseList: 1100, spec: (i) => ({ pickups: ["SSS", "HH", "HSS", "HS"][i % 4], scaleInches: 25.5, strings: 6 }), brands: ["Fender", "Gibson", "PRS", "Ibanez", "Gretsch", "Epiphone", "Squier", "Charvel", "Jackson", "Schecter"] },
  { category: "basses", subcategory: "electric-basses", type: "instrument", label: "bass", tags: ["bass", "electric", "4-string"], baseList: 900, spec: (i) => ({ strings: [4, 5][i % 2], scaleInches: 34 }), brands: ["Fender", "Music Man", "Ibanez", "Yamaha", "Schecter", "Gibson", "Rickenbacker", "Warwick"] },
  { category: "keyboards", subcategory: "acoustic-pianos", type: "instrument", label: "upright", tags: ["piano", "upright", "acoustic-piano", "keyboards"], baseList: 5000, spec: (i) => ({ keys: 88, action: "hammer", pedals: 3 }), brands: ["Kawai", "Yamaha", "Baldwin", "Steinway", "Boston", "Young Chang"] },
  { category: "accessories", subcategory: "benches", type: "accessory", label: "piano-bench", tags: ["piano", "bench", "seat", "piano-bench"], baseList: 220, spec: (i) => ({ heightAdjustable: i % 2 === 0, topMaterial: "padded" }), brands: ["On-Stage", "K&M", "Hercules", "Roc N Soc", "Griffin"] },
  { category: "keyboards", subcategory: "analog-synths", type: "instrument", label: "analog-synth", tags: ["synth", "analog", "keys", "keyboards"], baseList: 700, spec: (i) => ({ voices: 4 + (i % 8), arpeggiator: i % 3 === 0 }), brands: ["Moog", "Korg", "Sequential", "Behringer", "Roland", "Yamaha"] },
  { category: "keyboards", subcategory: "digital-keyboards", type: "instrument", label: "digital-synth", tags: ["synth", "digital", "workstation", "keys", "keyboards"], baseList: 1600, spec: (i) => ({ keys: 61 + (i % 2) * 10, aftertouch: true }), brands: ["Nord", "Korg", "Roland", "Yamaha", "Kurzweil", "Casio", "Kawai"] },
  { category: "drums", subcategory: "acoustic-sets", type: "instrument", label: "drum-set", tags: ["drums", "kit", "shells"], baseList: 2000, spec: (i) => ({ pieces: 4 + (i % 2), material: "maple" }), brands: ["DW", "Pearl", "Ludwig", "Tama", "Gretsch", "Mapex", "Yamaha", "Sonor"] },
  { category: "drums", subcategory: "cymbals", type: "instrument", label: "cymbal", tags: ["cymbals", "brass", "drums"], baseList: 350, spec: (i) => ({ sizeInches: [14, 16, 18, 20, 22][i % 5], family: ["crash", "ride", "hi-hat", "splash", "china"][i % 5] }), brands: ["Zildjian", "Sabian", "Meinl", "Paiste", "Istanbul"] },
  { category: "drums", subcategory: "hardware", type: "accessory", label: "throne", tags: ["drums", "throne", "hardware"], baseList: 120, spec: (i) => ({ roundTop: true, minHeight: "18 in" }), brands: ["DW", "Pearl", "Gibraltar", "Ludwig", "ROC-N-SOC", "Tama", "Gretsch"] },
  { category: "harmonicas", subcategory: "diatonic", type: "instrument", label: "harmonica", tags: ["harmonica", "blues", "10-hole"], baseList: 45, spec: (i) => ({ key: ["C", "G", "A", "D", "E"][i % 5], holes: 10 }), brands: ["Hohner", "Lee Oskar", "Suzuki", "Seydel", "Kongsheng"] },
  { category: "amplifiers", subcategory: "guitar-amplifiers", type: "amplifier", label: "guitar-amp", tags: ["amp", "guitar", "combo"], baseList: 700, spec: (i) => ({ wattage: 15 + 10 * (i % 8), effectLoop: i % 2 === 0 }), brands: ["Fender", "Marshall", "Vox", "Orange", "Blackstar", "Mesa", "Boss", "Yamaha"] },
  { category: "amplifiers", subcategory: "bass-amplifiers", type: "amplifier", label: "bass-amp", tags: ["amp", "bass", "combo"], baseList: 500, spec: (i) => ({ wattage: 100 + 50 * (i % 4), xlrDirect: true }), brands: ["Ampeg", "Fender", "Gallien-Krueger", "Markbass", "Hartke", "Yamaha"] },
  { category: "pro-audio", subcategory: "audio-interfaces", type: "pro-audio", label: "interface", tags: ["interface", "usb", "studio"], baseList: 200, spec: (i) => ({ inputs: 2 + (i % 3), maxSampleRate: "192 kHz" }), brands: ["Focusrite", "PreSonus", "Universal Audio", "Audient", "MOTU", "RME", "Native Instruments"] },
  { category: "dj", subcategory: "dj-controllers", type: "instrument", label: "dj-controller", tags: ["dj", "controller", "software"], baseList: 400, spec: (i) => ({ platters: 2, pads: 8 + (i % 4) }), brands: ["Pioneer DJ", "Roland", "Native Instruments", "Denon", "Numark", "Hercules"] },
  { category: "speakers", subcategory: "powered", type: "pro-audio", label: "powered-spkr", tags: ["speaker", "pa", "powered"], baseList: 800, spec: (i) => ({ sizeInches: [8, 10, 12, 15][i % 4], classD: true }), brands: ["JBL", "QSC", "Mackie", "Bose", "Yamaha", "Electro-Voice", "EV", "Cerwin-Vega"] },
  { category: "cables", subcategory: "instrument", type: "accessory", label: "instrument-cable", tags: ["cable", "1/4", "shielded"], baseList: 30, spec: (i) => ({ lengthFeet: 6 + 2 * (i % 6), color: "black" }), brands: ["Mogami", "D'Addario", "Hosa", "Planet Waves", "GLS", "Fender"] },
  { category: "cables", subcategory: "xlr", type: "accessory", label: "mic-cable", tags: ["cable", "mic", "xlr"], baseList: 25, spec: (i) => ({ lengthFeet: 10 + 5 * (i % 4) }), brands: ["Mogami", "Hosa", "Pro Co", "LyxPro", "Monoprice"] },
  { category: "picks", subcategory: "guitar", type: "accessory", label: "guitar-picks", tags: ["picks", "guitar", "plectrum"], baseList: 6, spec: (i) => ({ thickness: `${0.5 + 0.1 * (i % 15)}mm`, material: "nylon" }), brands: ["Dunlop", "Fender", "Ernie Ball", "D'Addario", "Gravity", "Clayton"] },
  { category: "stands", subcategory: "guitar", type: "accessory", label: "guitar-stand", tags: ["stand", "guitar", "a-frame"], baseList: 40, spec: (i) => ({ folding: i % 2 === 0, height: "adjustable" }), brands: ["Hercules", "On-Stage", "K&M", "Ultimate Support", "Fender", "Gator"] },
  { category: "accessories", subcategory: "stools", type: "accessory", label: "bench", tags: ["seat", "padded", "studio", "stool"], baseList: 90, spec: (i) => ({ cushion: "memory-foam" }), brands: ["On-Stage", "ROC-N-SOC", "Gibraltar", "Gator", "K&M", "Auray"] },
  { category: "accessories", subcategory: "straps", type: "accessory", label: "guitar-strap", tags: ["strap", "guitar", "cotton"], baseList: 35, spec: (i) => ({ width: "2 in" }), brands: ["Levy's", "D'Addario", "Fender", "Gibson", "Ernie Ball", "Dunlop"] },
  { category: "accessories", subcategory: "tuners", type: "accessory", label: "clip-tuner", tags: ["tuner", "clip", "chromatic"], baseList: 20, spec: (i) => ({ display: "LCD", color: true }), brands: ["Snark", "Boss", "D'Addario", "Fender", "Korg", "TC Electronic"] },
  { category: "basses", subcategory: "acoustic-basses", type: "instrument", label: "acoustic-bass", tags: ["bass", "acoustic", "4-string"], baseList: 600, spec: (i) => ({ strings: 4, preamp: i % 2 === 0 }), brands: ["Ibanez", "Fender", "Taylor", "Martin", "Cort", "Breedlove", "Gold Tone", "Kala"] },
  { category: "guitars", subcategory: "classical", type: "instrument", label: "classical", tags: ["guitar", "nylon", "classical"], baseList: 500, spec: (i) => ({ strings: 6, topWood: "cedar" }), brands: ["Cordoba", "Yamaha", "Kremona", "Alhambra", "Taylor", "Godin", "La Patrie", "Santiago"] },
];

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length]! as T;
}

function upc12(i: number): string {
  const n = 100_000_000_000 + (i % 900_000_000_000);
  return String(n).slice(0, 12);
}

function buildProduct(i: number): {
  sku: string;
  upc: string;
  name: string;
  brand: string;
  model: string;
  type: ProductType;
  category: string;
  subcategory: string;
  condition: { status: "new" | "used" | "open-box" | "demo"; grade: "mint" | "excellent" | "good" | "fair" | "poor"; notes?: string };
  includedItems: Array<{ type: string; description: string; condition: string }>;
  price: { list: number; sale: number; currency: string };
  specs: Record<string, unknown>;
  tags: string[];
  status: "active" | "inactive" | "discontinued";
  _qty: number; // for inventory; stripped before insert
} {
  const t = TEMPLATES[i % TEMPLATES.length]!;
  const brand = pick(t.brands, i);
  const [cst, cgr] = pick(CONDITION_TUPLES, i);
  const list = Math.max(5, t.baseList + (i % 200) * 3 + (i % 7) * 11);
  const sale = Math.round(list * (0.65 + ((i * 13) % 30) / 100));
  const sku = `BULK-${String(i + 1).padStart(6, "0")}`;
  const name = `${brand} ${t.label} #${i + 1} (${cst})`;
  const model = `${t.label.replace(/-/g, " ")} series ${(i % 1000) + 1}`;
  const brandSlug = brand.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const catTag = t.category;
  const tags = Array.from(new Set([...t.tags, brandSlug, catTag, t.subcategory, `line-${(i % 5) + 1}`]));
  const notes =
    cst === "new"
      ? "Factory sealed"
      : cst === "used"
        ? "Typical play wear; fully tested"
        : cst === "open-box"
          ? "Open box; unregistered warranty card"
          : "Demo unit from floor";
  const included: Array<{ type: string; description: string; condition: string }> = [];
  const strungInstrument = t.category === "guitars" || t.category === "basses";
  if (t.type === "instrument" && strungInstrument && i % 4 === 0) {
    included.push(
      { type: "gig-bag", description: "Padded bag", condition: "good" },
      { type: "cable", description: "Instrument cable 10ft", condition: cgr === "mint" || cgr === "excellent" ? "new" : "good" }
    );
  } else if (t.type === "instrument" && t.category === "keyboards" && i % 5 === 0) {
    included.push({ type: "power-supply", description: "Compatible power adapter (where applicable)", condition: "new" });
  } else if (t.category === "cables" && i % 3 === 0) {
    included.push({ type: "velcro-strap", description: "Cable wrap", condition: "new" });
  }
  const spec = t.spec(i);
  const idMod = 17;
  const status: "active" | "inactive" | "discontinued" = i % 53 === 0 ? "discontinued" : i % 31 === 0 ? "inactive" : "active";
  const _qty = 1 + ((i * 11) % 30);
  return {
    sku,
    upc: upc12(i),
    name,
    brand,
    model,
    type: t.type,
    category: t.category,
    subcategory: t.subcategory,
    condition: { status: cst, grade: cgr, notes: i % 7 === 0 ? notes : cst === "new" ? "" : notes },
    includedItems: included,
    price: { list, sale, currency: "USD" },
    specs: { ...spec, batchLine: (i % idMod) + 1, demoSerial: `SN-${(100000 + i).toString(16).toUpperCase()}` },
    tags,
    status,
    _qty,
  };
}

function stripForInsert(
  p: ReturnType<typeof buildProduct>
): Omit<ReturnType<typeof buildProduct>, "_qty"> {
  const { _qty: _drop, ...rest } = p;
  void _drop;
  return rest;
}

async function clearTrainingData() {
  await Promise.all([
    Product.deleteMany({}),
    Store.deleteMany({}),
    Customer.deleteMany({}),
    Inventory.deleteMany({}),
    InventoryEvent.deleteMany({}),
    Transaction.deleteMany({}),
  ]);
}

async function main() {
  const start = Date.now();
  await connectDatabase(URI!);
  console.log("Connected. Clearing sample collections (products, stores, customers, inventory, events, transactions)…");
  await clearTrainingData();

  const [store] = await Store.create([
    {
      name: "Downtown Music Supply",
      code: "MAIN",
      address: "100 Demo Street, Portland, OR 97201",
      phone: "503-555-0100",
    },
  ]);
  const storeId = store._id;
  console.log("Store:", store.name, "—", storeId.toString());

  await Customer.create({
    name: "Alex Student",
    email: "alex@example.com",
    phone: "503-555-0199",
  });

  const built: ReturnType<typeof buildProduct>[] = [];
  for (let i = 0; i < SEED_COUNT; i++) {
    built.push(buildProduct(i));
  }

  console.log(`Inserting ${SEED_COUNT} products in chunks of ${BATCH}…`);
  for (let s = 0; s < built.length; s += BATCH) {
    const chunk = built.slice(s, s + BATCH).map(stripForInsert);
    await Product.insertMany(chunk);
    process.stdout.write(`  products ${Math.min(s + BATCH, built.length)}/${built.length}\n`);
  }

  const invRows = built.map((p) => ({
    sku: p.sku,
    storeId,
    quantityOnHand: p._qty,
    quantityReserved: 0,
    reorderPoint: 2 + (p._qty % 4),
  }));

  const events = built.map((p) => ({
    sku: p.sku,
    storeId,
    type: "received" as const,
    quantityChange: p._qty,
    notes: "Initial bulk seed",
  }));

  console.log("Inserting inventory & inventory_events…");
  for (let s = 0; s < invRows.length; s += BATCH) {
    await Inventory.insertMany(invRows.slice(s, s + BATCH));
  }
  for (let s = 0; s < events.length; s += BATCH) {
    await InventoryEvent.insertMany(events.slice(s, s + BATCH));
  }

  const sec = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`Done in ${sec}s. Products: ${SEED_COUNT}, inventory rows: ${invRows.length}. storeId: ${storeId.toString()}`);
  console.log(`(Set SEED_PRODUCT_COUNT in .env to change count; default ${defaultCount}, max ${MAX_SEED}.)`);
  await mongoose.disconnect();
}

void main().catch((e) => {
  console.error(e);
  void mongoose.disconnect().finally(() => process.exit(1));
});
