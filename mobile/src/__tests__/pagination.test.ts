import { nextOffset } from "../api/hooks";
import type { StayListItem, StayPage } from "../api/types";

const page = (size: number, count: number): StayPage => ({
  count,
  results: Array.from({ length: size }, (_, i) => ({ slug: `stay-${i}` }) as StayListItem),
});

describe("nextOffset", () => {
  it("asks for the stays after the ones already loaded", () => {
    expect(nextOffset([page(10, 16)])).toBe(10);
  });

  it("stops once every result is loaded", () => {
    expect(nextOffset([page(10, 16), page(6, 16)])).toBeUndefined();
    expect(nextOffset([page(0, 0)])).toBeUndefined();
  });
});
