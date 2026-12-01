import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { journey } from "@/test/fixtures";
import { JourneyComparison } from "./JourneyComparison";

const train = journey();
const car = journey({
  mode: "car",
  label: "Your own petrol car",
  summary: "Drive yourself (not booked through us)",
  ticketed: false,
  legs: [{ mode: "car", label: "Your own petrol car", km: 230, minutes: 160 }],
  duration_minutes: 160,
  co2e_kg_trip: 87.4,
  price_trip: "0.00",
});

describe("JourneyComparison", () => {
  it("marks the recommended journey and the ones we don't sell", () => {
    render(<JourneyComparison journeys={[train, car]} recommended="train" guests={2} />);
    const [trainItem, carItem] = screen.getAllByRole("listitem");

    expect(within(trainItem).getByText("Recommended")).toBeTruthy();
    expect(within(trainItem).getByText("€86 return")).toBeTruthy();
    expect(within(carItem).queryByText("Recommended")).toBeNull();
    expect(within(carItem).getByText("For comparison")).toBeTruthy();
    expect(within(carItem).getByText("not booked")).toBeTruthy();
    expect(screen.getByText(/Return trip for 2 travellers/)).toBeTruthy();
  });

  it("draws each footprint relative to the worst option", () => {
    const { container } = render(<JourneyComparison journeys={[train, car]} recommended="train" guests={2} />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>("[style]")).map((bar) => bar.style.width);
    expect(bars.map((width) => parseFloat(width))).toEqual([expect.closeTo((9.6 / 87.4) * 100, 2), 100]);
  });
});
