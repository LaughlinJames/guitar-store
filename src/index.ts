import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDatabase, getConnectionState } from "./config/database.js";
import { productsRouter } from "./routes/products.js";
import { inventoryRouter } from "./routes/inventory.js";
import { inventoryEventsRouter } from "./routes/inventoryEvents.js";
import { transactionsRouter } from "./routes/transactions.js";
import { storesRouter } from "./routes/stores.js";
import { errorHandler, httpError } from "./middleware/errorHandler.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    console.error(`Missing or empty ${name} in environment.`);
    process.exit(1);
  }
  return value;
}

const app = express();
app.use(express.json({ limit: "1mb" }));

const clientOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : ["http://localhost:5174", "http://127.0.0.1:5174"];

app.use(
  cors({
    origin: clientOrigins,
  })
);

const port = Number(process.env.PORT) || 3000;
const mongodbUri = requireEnv("MONGODB_URI");

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    db: getConnectionState(),
  });
});

app.use("/api/stores", storesRouter);
app.use("/api/products", productsRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/inventory-events", inventoryEventsRouter);
app.use("/api/transactions", transactionsRouter);

app.use("/api", (_req, _res, next) => {
  next(httpError(404, "Not found"));
});

app.use(errorHandler);

async function main() {
  try {
    await connectDatabase(mongodbUri);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err);
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

void main();
