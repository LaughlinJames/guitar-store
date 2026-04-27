import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

/**
 * Catches any thrown error in route handlers and returns a JSON error response.
 * Keeps 404 vs validation errors readable for a learning app.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ error: "Validation failed", details: err.message });
    return;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: "Invalid id or value", details: err.message });
    return;
  }
  if (isMongoDuplicateKeyError(err)) {
    res.status(409).json({ error: "Duplicate key (already exists).", details: (err as { keyValue: unknown }).keyValue });
    return;
  }

  if (isHttpError(err)) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }

  const message = err instanceof Error ? err.message : "Unexpected error";
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error", details: message });
}

type HttpError = Error & { status: number; details?: unknown };

function isHttpError(err: unknown): err is HttpError {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { status?: unknown; message?: unknown };
  return typeof e.status === "number" && e.status >= 400 && e.status < 600 && typeof e.message === "string";
}

function isMongoDuplicateKeyError(err: unknown): err is { code: number; keyValue: unknown } {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: number };
  return e.code === 11_000;
}

export function httpError(status: number, message: string, details?: unknown): HttpError {
  const err = new Error(message) as HttpError;
  err.status = status;
  err.details = details;
  return err;
}
