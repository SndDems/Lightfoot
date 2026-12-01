import { describe, expect, it } from "vitest";
import { all, first, resolveOrigin } from "./origin";
import type { Origin } from "./types";

const origins: Origin[] = ["lille", "lyon", "paris"].map((slug) => ({
  slug,
  name: slug,
  country: "France",
  latitude: 0,
  longitude: 0,
}));

describe("resolveOrigin", () => {
  it("takes the first known candidate: the URL, then the remembered cookie", () => {
    expect(resolveOrigin(origins, "lyon", "lille").slug).toBe("lyon");
    expect(resolveOrigin(origins, undefined, "lille").slug).toBe("lille");
    expect(resolveOrigin(origins, "atlantis", "lille").slug).toBe("lille");
  });

  it("falls back to Paris, then to the first city", () => {
    expect(resolveOrigin(origins, "atlantis").slug).toBe("paris");
    expect(resolveOrigin(origins.slice(0, 2)).slug).toBe("lille");
  });
});

describe("search params", () => {
  it("reads repeated and comma-separated values", () => {
    expect(first(["a", "b"])).toBe("a");
    expect(all(["cabin,yurt", "mill"])).toEqual(["cabin", "yurt", "mill"]);
    expect(all(undefined)).toEqual([]);
  });
});
