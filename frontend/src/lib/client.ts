// Browser-side API calls. They go through Next's /api rewrite, so Django's
// session and CSRF cookies are same-origin with the site.

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown,
  ) {
    super(`Request failed with status ${status}`);
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function ensureCsrfCookie() {
  if (!readCookie("csrftoken")) await fetch("/api/auth/csrf", { credentials: "same-origin" });
}

export async function api<T>(
  path: string,
  { method = "GET", body, signal }: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") {
    await ensureCsrfCookie();
    headers["Content-Type"] = "application/json";
    headers["X-CSRFToken"] = readCookie("csrftoken") ?? "";
  }
  const response = await fetch(`/api/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    signal,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}

/** Flattens Django REST Framework errors into per-field and general messages. */
export function readErrors(error: unknown): { fields: Record<string, string>; general: string | null } {
  if (!(error instanceof ApiError)) {
    return { fields: {}, general: "Something went wrong. Check your connection and try again." };
  }
  if (error.status === 429) {
    return { fields: {}, general: "Too many attempts. Please wait a minute and try again." };
  }
  const fields: Record<string, string> = {};
  let general: string | null = null;
  if (error.data && typeof error.data === "object") {
    for (const [key, value] of Object.entries(error.data as Record<string, unknown>)) {
      const message = Array.isArray(value) ? String(value[0]) : String(value);
      if (key === "detail" || key === "non_field_errors") general = message;
      else fields[key] = message;
    }
  }
  if (!general && Object.keys(fields).length === 0) general = "Something went wrong. Please try again.";
  return { fields, general };
}
