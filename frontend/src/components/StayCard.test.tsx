import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { stayCard } from "@/test/fixtures";
import { StayCard } from "./StayCard";

describe("StayCard", () => {
  it("links to the stay with the search's origin and shows the recommended journey", () => {
    render(<StayCard stay={stayCard()} query="from=paris&guests=2" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/stays/maison-de-la-baie?from=paris&guests=2");
    expect(screen.getByText("2h 15 by train")).toBeTruthy();
    expect(screen.getByText("2.4 kg CO₂e each way")).toBeTruthy();
    expect(screen.getByText("€120")).toBeTruthy();
    expect(screen.getByText("72")).toBeTruthy(); // eco score badge
  });

  it("shows capacity instead when there's no journey", () => {
    render(<StayCard stay={stayCard({ journey: null })} query="" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/stays/maison-de-la-baie");
    expect(screen.getByText("Sleeps 4")).toBeTruthy();
  });
});
