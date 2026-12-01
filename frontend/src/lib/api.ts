// Server-side data access. Each page asks Django's GraphQL API for exactly
// the fields it renders, in one request (queries live in ./queries.ts).
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { graphql } from "./graphql";
import {
  CATALOG_QUERY,
  HOME_QUERY,
  METHODOLOGY_QUERY,
  STAY_QUERY,
  STAY_SLUGS_QUERY,
  STAY_SUMMARY_QUERY,
  STAYS_QUERY,
} from "./queries";
import type { Catalog, Impact, Methodology, StayCardData, StayDetail, StayList } from "./types";

/** Most results a search page shows; the API's own maximum. */
export const SEARCH_PAGE_SIZE = 100;

/** Origins, features and filter choices: change rarely, so cache them briefly. */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("minutes");
  return (await graphql<{ catalog: Catalog }>(CATALOG_QUERY)).catalog;
}

export async function getMethodology(): Promise<Methodology> {
  "use cache";
  cacheLife("hours");
  return (await graphql<{ methodology: Methodology }>(METHODOLOGY_QUERY)).methodology;
}

export type StaySearch = {
  from?: string;
  guests?: number;
  max_minutes?: string;
  type?: string[];
  landscape?: string[];
  features?: string[];
  check_in?: string;
  check_out?: string;
  sort?: string;
};

/** Turns URL-style search values into the API's StaySearchInput. */
export function toSearchInput(search: StaySearch) {
  return {
    origin: search.from || null,
    guests: search.guests ?? 2,
    max_minutes: search.max_minutes ? Number(search.max_minutes) : null,
    stay_types: search.type ?? [],
    landscapes: search.landscape ?? [],
    features: search.features ?? [],
    check_in: search.check_in || null,
    check_out: search.check_out || null,
    sort: search.sort || null,
  };
}

export async function getStays(search: StaySearch): Promise<StayList> {
  const variables = { search: toSearchInput(search), limit: SEARCH_PAGE_SIZE };
  return (await graphql<{ stays: StayList }>(STAYS_QUERY, variables)).stays;
}

export type HomeData = {
  nearby: Pick<StayList, "count" | "results">;
  within_four_hours: { count: number };
  impact: Impact;
};

export function getHomeData(origin: string): Promise<HomeData> {
  return graphql<HomeData>(HOME_QUERY, { origin });
}

export async function getStay(slug: string, search: { from?: string; guests?: number }): Promise<StayDetail> {
  const variables = { slug, origin: search.from ?? null, guests: search.guests ?? 2 };
  const { stay } = await graphql<{ stay: StayDetail | null }>(STAY_QUERY, variables);
  if (!stay) notFound();
  return stay;
}

export type StaySummary = Pick<
  StayCardData,
  "slug" | "name" | "tagline" | "stay_type_label" | "region" | "area" | "eco_score" | "price_per_night"
>;

/** What metadata and share images need. Doesn't depend on the visitor, so it's cached. */
export async function getStaySummary(slug: string): Promise<StaySummary | null> {
  "use cache";
  cacheLife("hours");
  return (await graphql<{ stay: StaySummary | null }>(STAY_SUMMARY_QUERY, { slug })).stay;
}

/** Every published stay's slug, for the sitemap. */
export async function getStaySlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  const slugs: string[] = [];
  for (let offset = 0; ; offset += SEARCH_PAGE_SIZE) {
    const { stays } = await graphql<{ stays: { count: number; results: { slug: string }[] } }>(STAY_SLUGS_QUERY, {
      offset,
      limit: SEARCH_PAGE_SIZE,
    });
    slugs.push(...stays.results.map((stay) => stay.slug));
    if (offset + SEARCH_PAGE_SIZE >= stays.count) return slugs;
  }
}
