# Music store inventory & POS (learning app)

A small full-stack sample for a retail music store: **MongoDB** for flexible product documents, **inventory** and **inventory events**, a simple **POS** flow that records **transactions** and debits **stock** in a single database transaction.

**Stack:** Node.js, Express, MongoDB (Mongoose), React (Vite), TypeScript, Tailwind CSS v4.

## Prerequisites

- **Node.js** 18+ (LTS recommended)
- A running **MongoDB** 5+ instance and a **connection string** to a database (local or Atlas)

## Quick start

1. **Clone and install dependencies**

   ```bash
   cd guitar-store
   npm install
   cd client && npm install && cd ..
   ```

2. **Configure the API**

   Copy the example environment file and set your MongoDB URI.

   ```bash
   cp .env.example .env
   # Edit .env and set MONGODB_URI (e.g. mongodb://127.0.0.1:27017/musicstore)
   ```

3. **Load sample data** (deletes and recreates the training collections: `products`, `stores`, `customers`, `inventory`, `inventory_events`, `transactions`). By default it inserts **5000** generated products, one **store**, one **customer**, and matching **inventory** plus **received** events. Each product line (template) has a **dedicated `brands` list** so guitar rows only use guitar brands, `keyboards` use keyboard makers, `speakers` use PA/Hi‑Fi names, `drums` (including **cymbals** in subcategory) use drum and cymbal brands, and so on—never a random global brand. Top-level `category` values include `guitars`, `basses`, `keyboards`, `drums`, `speakers`, `amplifiers`, `pro-audio`, `dj`, `cables`, `picks`, `stands`, `harmonicas`, `accessories`. Override the count with **`SEED_PRODUCT_COUNT`** in `.env` (allowed range `1`–`100000`).

   ```bash
   npm run seed
   ```

   The script prints a **store** `_id` you can use in the **POS** and **Inventory** UIs, or you can use the “Store” dropdown (loaded from `GET /api/stores`).

4. **Run the app in development**

   ```bash
   npm run dev
   ```

   - **API:** [http://localhost:3000](http://localhost:3000) — try [http://localhost:3000/health](http://localhost:3000/health)
   - **UI:** [http://localhost:5174](http://localhost:5174) (this project’s Vite dev server **uses 5174** on purpose, so the default 5173 port stays free for other apps; Vite proxies `/api` to the API)

   If you set **`CORS_ORIGIN`** in `.env`, use your actual UI origin (e.g. `http://localhost:5174`). If 5174 is also taken, change `server.port` in `client/vite.config.ts` and add that origin to `CORS_ORIGIN` or the API defaults in `src/index.ts`.

   **Troubleshooting:** If the UI shows an error like `Unexpected token '<' … is not valid JSON`, the browser received HTML (usually the Vite `index.html`) instead of the API. The UI must load the API **through the Vite proxy** (`/api` → `http://127.0.0.1:3000`) or call the API URL directly with CORS allowed. That means the **Express server must be running** on port **3000** (or change `target` in `client/vite.config.ts` to match `PORT` in `.env`). Use `npm run dev` from the **repo root** so both processes start, or run `npm run dev:server` and `npm run dev:client` in two terminals.

## npm scripts (root `package.json`)

| Script         | What it does |
|----------------|---------------|
| `npm run dev`  | Runs **API** and **Vite** together for local development. |
| `npm run dev:server` | API only (tsx + watch). |
| `npm run dev:client` | React app only. |
| `npm run build`      | TypeScript compile of the **server** to `dist/`. |
| `npm run build:all`  | Server + client production builds. |
| `npm start`          | Run compiled server: `node dist/index.js` (build first). |
| `npm run seed`       | Seed store, **~5000** products (see `SEED_PRODUCT_COUNT`), inventory, and initial received events. |

## API overview

All JSON APIs are under `/api` with consistent error JSON: `{ "error": "...", "details"?: ... }` when something fails.

| Method & path | Purpose |
|---------------|--------|
| `GET /health` | Liveness; includes MongoDB connection state. |
| `GET /api/stores` | **Extra helper:** list stores (so the UI can pick `storeId`). |
| `GET /api/products` | List/search. Query: `q` — tries **exact `upc` / `sku`** (POS barcodes) first, then text index (includes `upc` + other fields), plus `type`, `category`, `conditionStatus`, `status`, `tag`, `brand`, `limit`. JSON: `count` = **total** rows matching the filters (uncapped), `returned` = rows in `products`, `limit` = cap used for that request. |
| `GET /api/products/:sku` | One product (SKU is the natural key, uppercased in the app). |
| `POST /api/products` | Create product; validates required fields. |
| `PUT /api/products/:sku` | Update by SKU. |
| `GET /api/inventory` | Optional: `?sku=`, `?storeId=`. |
| `POST /api/inventory/receive` | Body: `sku`, `storeId`, `quantity`, `notes?` — updates stock and appends a **received** event. |
| `POST /api/inventory/adjust` | Body: `sku`, `storeId`, `quantityChange` (non-zero), `notes?` — **adjusted** event. |
| `GET /api/inventory-events` | Optional: `?sku=`, `?storeId=`, `?limit=`. |
| `POST /api/transactions` | POS sale: creates `transaction`, debits `inventory` per line, and writes **sold** `inventory_events` in a client session. |

## MongoDB: collections & indexes

- **products** — Text index on `name`, `brand`, `model`, `sku`, `category`, `tags`; single-field indexes on `brand`, `category`, `type`, `status`, `tags`, `condition.status`; unique `sku`.
- **inventory** — Unique compound on `(sku, storeId)`.
- **inventory_events** — Indexes on `sku+storeId+createdAt`, `sourceTransactionId`, `type+createdAt`.
- **transactions** — Unique `transactionId`; indexes on `storeId+soldAt`, `cashierId`, etc.

`specs` on products is a **loose** object (`Schema.Types.Mixed`) so you can model guitars, PA gear, or cables in one collection.

## Project layout (high level)

```text
.
├── .env.example
├── client/                 # Vite + React + Tailwind
│   ├── src/
│   │   ├── pages/          # Products, form, detail, inventory, POS, events
│   │   ├── components/     # Layout, nav
│   │   └── lib/api.ts
│   └── vite.config.ts      # /api → localhost:3000 in dev
├── src/                    # Express + Mongoose
│   ├── index.ts
│   ├── config/
│   ├── models/
│   ├── routes/
│   ├── validation/
│   ├── middleware/
│   └── seed.ts
└── README.md
```

## Learning tips

- Use **Compass** or **mongosh** to browse `products` vs `inventory` and watch `inventory_events` after a **receive**, **adjust**, or **POS** sale.
- The POS endpoint uses **multi-document transaction** so either the sale + stock updates all succeed, or the database rolls them back.
- This project intentionally has **no authentication**; add auth before any real exposure.

## License

Educational / MIT-like — use freely for learning MongoDB and full-stack patterns.
