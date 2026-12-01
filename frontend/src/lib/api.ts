// Server-side data access: Server Components call Django directly.
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import type { Catalog, Impact, Methodology, StayDetail, StayList } from "./types";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

type Params = Record<string, string | number | undefined | null>;

async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const url = new URL(`/api/${path}`, API_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" } });
  } catch (cause) {
    // Next.js aborts in-flight work it no longer needs; let that pass through.
    if (cause instanceof Error && cause.name === "AbortError") throw cause;
    throw new Error(`Couldn't reach the Lightfoot API at ${API_URL}. Is the Django server running?`, { cause });
  }
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The API answered ${response.status} for ${url.pathname}${url.search}`);
  return (await response.json()) as T;
}

/** Origins, features and filter choices: change rarely, so cache them briefly. */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("minutes");
  return apiGet<Catalog>("catalog");
}

export async function getMethodology(): Promise<Methodology> {
  "use cache";
  cacheLife("hours");
  return apiGet<Methodology>("methodology");
}

export type StaySearch = {
  from?: string;
  guests?: number;
  max_minutes?: string;
  type?: string;
  landscape?: string;
  features?: string;
  check_in?: string;
  check_out?: string;
  sort?: string;
};

export function getStays(search: StaySearch): Promise<StayList> {
  return apiGet<StayList>("stays", search);
}

export function getStay(slug: string, search: { from?: string; guests?: number }): Promise<StayDetail> {
  return apiGet<StayDetail>(`stays/${encodeURIComponent(slug)}`, search);
}

export function getImpact(): Promise<Impact> {
  return apiGet<Impact>("impact");
}
