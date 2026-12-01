import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../config";
import { graphql } from "./graphql";
import { ORIGINS_QUERY, STAY_QUERY, STAYS_QUERY } from "./queries";
import type { Origin, Sort, StayDetail, StayPage } from "./types";

export function useOrigins() {
  return useQuery({
    queryKey: ["origins"],
    queryFn: async () => (await graphql<{ catalog: { origins: Origin[] } }>(ORIGINS_QUERY)).catalog.origins,
    staleTime: 60 * 60 * 1000, // departure cities hardly ever change
  });
}

/** Offset of the next page, or undefined once every result is loaded. */
export function nextOffset(pages: StayPage[]): number | undefined {
  const loaded = pages.reduce((total, page) => total + page.results.length, 0);
  const count = pages.at(-1)?.count ?? 0;
  return loaded < count ? loaded : undefined;
}

/** Search results, fetched a page at a time as the list scrolls. */
export function useStays(origin: string, sort: Sort) {
  return useInfiniteQuery({
    queryKey: ["stays", origin, sort],
    queryFn: async ({ pageParam }) => {
      const variables = { search: { origin, sort }, limit: PAGE_SIZE, offset: pageParam };
      return (await graphql<{ stays: StayPage }>(STAYS_QUERY, variables)).stays;
    },
    initialPageParam: 0,
    getNextPageParam: (_last, pages) => nextOffset(pages),
  });
}

export function useStay(slug: string, origin: string) {
  return useQuery({
    queryKey: ["stay", slug, origin],
    queryFn: async () => (await graphql<{ stay: StayDetail | null }>(STAY_QUERY, { slug, origin })).stay,
  });
}
