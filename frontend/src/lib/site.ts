/** The public site's origin, for canonical URLs, the sitemap, share images and structured data. */
export const SITE_URL =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}

/** Open Graph fields every page shares. A page's own `openGraph` replaces its parent's, so pages spread this in. */
export const OPEN_GRAPH = { siteName: "Lightfoot", locale: "en_GB", type: "website" } as const;

/** schema.org description of a stay, for search engines (rendered as JSON-LD). */
export function stayJsonLd(stay: {
  slug: string;
  name: string;
  tagline: string;
  area: string;
  region: string;
  latitude: number;
  longitude: number;
  price_per_night: string;
  features: { name: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: stay.name,
    description: stay.tagline,
    url: absoluteUrl(`/stays/${stay.slug}`),
    address: { "@type": "PostalAddress", addressLocality: stay.area, addressRegion: stay.region },
    geo: { "@type": "GeoCoordinates", latitude: stay.latitude, longitude: stay.longitude },
    priceRange: `From €${Math.round(Number(stay.price_per_night))} per night`,
    amenityFeature: stay.features.map((feature) => ({
      "@type": "LocationFeatureSpecification",
      name: feature.name,
      value: true,
    })),
  };
}

/** JSON for a <script type="application/ld+json">, with `<` escaped so content can't close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
