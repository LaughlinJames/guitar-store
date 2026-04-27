const base = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

function url(path: string) {
  if (path.startsWith("http")) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function looksLikeHtml(s: string): boolean {
  const t = s.trimStart();
  return t.startsWith("<!") || t.startsWith("<html") || t.startsWith("<HTML");
}

function parseJsonOrThrow(text: string, res: Response): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  if (looksLikeHtml(trimmed)) {
    throw new ApiError(
      [
        "The server returned an HTML page instead of JSON from the API.",
        "Usually that means the request did not reach Express (port 3000):",
        "start the API (`npm run dev` from the repo root, or `npm run dev:server`),",
        "or if you use `vite preview`, keep the API running so the proxy can forward /api.",
      ].join(" "),
      res.status,
      null
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError(
      `Response was not valid JSON (${res.status}). First line: ${trimmed.slice(0, 120)}`,
      res.status,
      null
    );
  }
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url(path), {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const text = await res.text();
  const data = parseJsonOrThrow(text, res);
  if (!res.ok) {
    const msg =
      data && typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : res.statusText;
    throw new ApiError(msg, res.status, data);
  }
  return data as T;
}
