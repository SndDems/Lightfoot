import { describe, expect, it } from "vitest";
import { stayCard } from "@/test/fixtures";
import { jsonLdScript, stayJsonLd } from "./site";

describe("structured data", () => {
  it("describes a stay as a schema.org LodgingBusiness", () => {
    const feature = { slug: "car-free", name: "Car-free welcome", category: "mobility" as const, description: "", points: 12 };
    const data = stayJsonLd(stayCard({ features: [feature] }));
    expect(data["@type"]).toBe("LodgingBusiness");
    expect(data.url).toMatch(/\/stays\/maison-de-la-baie$/);
    expect(data.priceRange).toBe("From €120 per night");
    expect(data.amenityFeature).toEqual([
      { "@type": "LocationFeatureSpecification", name: "Car-free welcome", value: true },
    ]);
  });

  it("can't be used to close the script tag", () => {
    const script = jsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(script).not.toContain("<");
    expect(JSON.parse(script).name).toBe("</script><script>alert(1)</script>");
  });
});
