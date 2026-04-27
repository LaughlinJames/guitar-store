import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Parent folder = repo root (so we read `PORT` from the same `.env` as Express). */
function apiProxyTarget(mode: string) {
  const root = path.resolve(__dirname, "..");
  const env = loadEnv(mode, root, "");
  const port = env.PORT?.trim() || "3000";
  return `http://127.0.0.1:${port}`;
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const target = apiProxyTarget(mode);
  const apiProxy = {
    "/api": {
      target,
      changeOrigin: true,
    },
  } as const;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Default Vite 5173 is left free in case you run another app there
      port: 5174,
      strictPort: true,
      proxy: { ...apiProxy },
    },
    // Without this, `vite preview` serves /api/* as index.html → "not valid JSON" errors
    preview: {
      port: 5174,
      strictPort: true,
      proxy: { ...apiProxy },
    },
  };
});
