import { vi } from "vitest";

type Reply = { status?: number; json?: unknown };
/** Keyed by "METHOD path", e.g. "POST quote" for POST /api/quote. Receives the parsed JSON body. */
export type Routes = Record<string, (body: Record<string, unknown> | undefined) => Reply>;

/** Replaces fetch with a fake Django API; fails loudly on any request the test didn't expect. */
export function mockApi(routes: Routes) {
  // A CSRF cookie is already set, as after the first visit.
  document.cookie = "csrftoken=test-token";
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).replace(/^\/api\//, "")}`;
    const route = routes[key];
    if (!route) throw new Error(`Unexpected request: ${key}`);
    const { status = 200, json = null } = route(init?.body ? JSON.parse(String(init.body)) : undefined);
    return new Response(status === 204 ? null : JSON.stringify(json), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** The parsed JSON bodies sent for one route, in order. */
export function sentBodies(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls
    .filter(([input, init]) => String(input) === `/api/${path}` && (init?.method ?? "GET") === method)
    .map(([, init]) => JSON.parse(String(init?.body)));
}
