# Guitar Store — Inventory & POS (learning project)

A full-stack sample for a music retail shop: flexible **product** documents in MongoDB, **inventory** with an **audit trail** of stock events, and a simple **point-of-sale** flow that records sales and updates stock in a **database transaction**. The goal is to learn how document modeling, indexing, and transactional updates work in a small but realistic app.

There is **no authentication** in this repo; treat it as a local or classroom exercise until you add proper auth and hardening.

---

## Features

- **Product catalog** — Search and filter by name, brand, category, tags, condition, and status; full product detail with dynamic `specs`, `includedItems`, and per-store inventory.
- **Inventory** — Receive stock, apply adjustments; every change appends a row in `inventory_events`.
- **POS** — Add line items, complete a sale; creates a `transaction`, decrements `inventory`, and records **sold** events. Search supports **name / brand / text**, **exact UPC and SKU** (for barcode scanners), and **MongoDB text search** as a fallback.
- **Seed data** — `npm run seed` loads a demo store, customer, and (by default) **5,000** products with category-appropriate **brands** and matching inventory. Configure volume with `SEED_PRODUCT_COUNT` in `.env`.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| API | [Node.js](https://nodejs.org/), [Express](https://expressjs.com/), [TypeScript](https://www.typescriptlang.org/) |
| Database | [MongoDB](https://www.mongodb.com/) with [Mongoose](https://mongoosejs.com/) |
| UI | [React](https://react.dev/), [Vite](https://vitejs.dev/), [Tailwind CSS](https://tailwindcss.com/) v4, [React Router](https://reactrouter.com/) |

---

## Prerequisites

- **Node.js** 18+ (LTS recommended)
- **MongoDB** 5+ reachable via a connection string (local install, Docker, or [MongoDB Atlas](https://www.mongodb.com/atlas))

---

## Quick start

### 1. Install dependencies

```bash
cd guitar-store
npm install
cd client && npm install && cd ..
```

### 2. Environment

Copy the example env file and set at least `MONGODB_URI`:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | Yes | Connection string, including database name (e.g. `mongodb://127.0.0.1:27017/musicstore`) |
| `PORT` | No | API port; default `3000` |
| `SEED_PRODUCT_COUNT` | No | How many products `npm run seed` creates (default `5000`, max `100000`) |
| `CORS_ORIGIN` | No | Comma-separated browser origins; defaults include `http://localhost:5174` |

The real `.env` file is **gitignored**; only `.env.example` is committed.

### 3. Seed the database (optional but recommended)

This **clears and repopulates** the collections used for training: `products`, `stores`, `customers`, `inventory`, `inventory_events`, and `transactions`.

```bash
npm run seed
```

The script logs a **store** id you can use in the UIs, or use the **Store** dropdown in the app (data comes from `GET /api/stores`).

### 4. Run in development

From the **repository root**:

```bash
npm run dev
```

- **API:** [http://localhost:3000](http://localhost:3000) — health check: [http://localhost:3000/health](http://localhost:3000/health)
- **Web UI:** [http://localhost:5174](http://localhost:5174)

The Vite dev server is fixed to **port 5174** so the usual **5173** port stays free for other tools. In development, the UI calls `/api/...` on the same host; Vite **proxies** `/api` to the API (see `client/vite.config.ts`, which also reads `PORT` from the root `.env` for the proxy target).

**If the UI shows a JSON parse error about `<!DOCTYPE`:** the response was HTML (often the Vite shell), not the API. Start the API and use `npm run dev` from the project root, or run `npm run dev:server` and `npm run dev:client` in two terminals. Ensure nothing else is bound to the API `PORT` you configured.

### 5. Production-style builds

```bash
npm run build        # compile server to dist/
npm run build:all    # server + client (client output: client/dist)
npm start            # run node dist/index.js (after npm run build)
```

Serving the static client from the same Express process is not wired in this repo; in production you would typically use a reverse proxy, CDN, or embed static files behind the API if you choose.

---

## npm scripts (root)

| Command | Description |
|--------|-------------|
| `npm run dev` | API + Vite together ([concurrently](https://github.com/open-cli-tools/concurrently)) |
| `npm run dev:server` | API only, with watch |
| `npm run dev:client` | Vite only |
| `npm run build` | TypeScript build for the server into `dist/` |
| `npm run build:all` | Server build + Vite client build |
| `npm start` | Run compiled server from `dist/` |
| `npm run seed` | Run `src/seed.ts` to load demo data |

---

## API (summary)

All JSON routes live under `/api` except `GET /health`. Errors return JSON like `{ "error": "...", "details"?: ... }`.

| Method & path | Description |
|---------------|-------------|
| `GET /health` | Liveness; includes MongoDB connection state |
| `GET /api/stores` | List stores (for `storeId` in forms) |
| `GET /api/products` | List/search. Query `q` tries **exact `upc` / `sku` first** (barcode-friendly), then **$text** on indexed fields. Other params: `type`, `category`, `conditionStatus`, `status`, `tag`, `brand`, `limit`. Response includes `count` (total matches), `returned` (rows in the array), `limit` (per-request cap), and `products` |
| `GET /api/products/:sku` | One product by SKU |
| `POST /api/products` | Create product (validated) |
| `PUT /api/products/:sku` | Update by SKU |
| `GET /api/inventory` | `?sku=`, `?storeId=` optional |
| `POST /api/inventory/receive` | Body: `sku`, `storeId`, `quantity`, `notes?` |
| `POST /api/inventory/adjust` | Body: `sku`, `storeId`, `quantityChange`, `notes?` |
| `GET /api/inventory-events` | `?sku=`, `?storeId=`, `?limit=` optional |
| `POST /api/transactions` | Create sale; debits stock and appends **sold** events in a client session |

---

## MongoDB collections (overview)

- **products** — Soft schema for many instrument/accessory types; `specs` is `Mixed`. Text index and others on `sku`, brand, category, tags, and related fields. Unique `sku`.
- **stores**, **customers** — Minimal documents for the learning scenario.
- **inventory** — `sku` + `storeId` (unique together), quantities, reorder point.
- **inventory_events** — `received`, `sold`, `returned`, `transferred`, `adjusted` with `quantityChange` and optional `sourceTransactionId`.
- **transactions** — Line items, totals, payment block for demos.

Re-run `npm run seed` anytime you want a clean slate; it removes data in these collections as documented in `src/seed.ts`.

---

## Repository layout

```text
.
├── .env.example
├── client/                 # Vite + React + Tailwind
│   ├── src/
│   │   ├── pages/         # Products, forms, inventory, POS, events
│   │   ├── components/    # App shell + navigation
│   │   └── lib/           # fetch wrapper for /api
│   └── vite.config.ts     # dev proxy: /api → API (PORT from root .env)
├── src/                    # Express + Mongoose
│   ├── index.ts
│   ├── config/            # database connection
│   ├── models/
│   ├── routes/
│   ├── validation/
│   ├── middleware/
│   └── seed.ts
├── package.json
└── tsconfig.json
```

---

## Learning ideas

- Open **Compass** or **mongosh** and compare `products` with `inventory` and `inventory_events` after a receive, an adjustment, and a sale.
- Inspect how **multi-document transactions** are used in `src/routes/transactions.ts` and inventory routes.
- Experiment with `SEED_PRODUCT_COUNT` and re-seeding to test list performance and indexes.

---

## License

Use freely for learning and teaching. Add a proper open-source license file if you publish the project publicly.
