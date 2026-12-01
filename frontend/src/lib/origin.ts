import type { Origin } from "./types";

/** Cookie remembering the traveller's home city between visits. */
export const ORIGIN_COOKIE = "lf_origin";
export const DEFAULT_ORIGIN = "paris";

export function resolveOrigin(origins: Origin[], ...candidates: (string | undefined)[]): Origin {
  for (const slug of [...candidates, DEFAULT_ORIGIN]) {
    const match = slug ? origins.find((origin) => origin.slug === slug) : undefined;
    if (match) return match;
  }
  return origins[0];
}

/** First value of a search param that may be repeated. */
export function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** All values of a search param, accepting both `a&a` and `a,b` forms. */
export function all(value: string | string[] | undefined): string[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.flatMap((v) => v.split(",")).filter(Boolean);
}
