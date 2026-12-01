import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getStaySlugs } from "@/lib/api";
import { absoluteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built per request (and cached for an hour in getStaySlugs) so `next build` never needs the API.
  await connection();
  const slugs = await getStaySlugs();
  return [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/stays"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/methodology"), changeFrequency: "monthly", priority: 0.4 },
    ...slugs.map((slug) => ({
      url: absoluteUrl(`/stays/${slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
