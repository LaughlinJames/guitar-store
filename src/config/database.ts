import mongoose from "mongoose";

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set("strictQuery", true);
  return mongoose.connect(uri);
}

export function getConnectionState(): "disconnected" | "connected" | "connecting" {
  const map: Record<number, "disconnected" | "connected" | "connecting"> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
  };
  return map[mongoose.connection.readyState] ?? "disconnected";
}
