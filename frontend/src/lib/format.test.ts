import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDateRange,
  formatDuration,
  formatEuro,
  formatKg,
  nextWeekend,
  plural,
  todayInFrance,
} from "./format";

describe("formatEuro", () => {
  it("rounds to whole euros unless cents are asked for", () => {
    expect(formatEuro("120.00")).toBe("€120");
    expect(formatEuro(86.24, { cents: true })).toBe("€86.24");
  });
});

describe("formatDuration", () => {
  it.each([
    [45, "45 min"],
    [60, "1h"],
    [135, "2h 15"],
    [125, "2h 05"],
  ])("%i minutes → %s", (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe("formatKg", () => {
  it("keeps one decimal for small amounts and switches to tonnes", () => {
    expect(formatKg(2.44)).toBe("2.4 kg");
    expect(formatKg(12.6)).toBe("13 kg");
    expect(formatKg(1500)).toBe("1.5 t");
  });
});

describe("dates", () => {
  it("shortens ranges within a year", () => {
    expect(formatDateRange("2026-12-04", "2026-12-06")).toBe("4 Dec – 6 Dec 2026");
    expect(formatDateRange("2026-12-28", "2027-01-02")).toBe("28 Dec 2026 – 2 Jan 2027");
  });

  it("adds days across months", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });

  it("finds the next Friday to Sunday at least three days out", () => {
    expect(nextWeekend("2026-12-01")).toEqual({ checkIn: "2026-12-04", checkOut: "2026-12-06" }); // a Tuesday
    expect(nextWeekend("2026-12-03")).toEqual({ checkIn: "2026-12-11", checkOut: "2026-12-13" }); // Thursday: too close
  });

  it("uses the date in France, not UTC", () => {
    expect(todayInFrance(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-02");
  });
});

describe("plural", () => {
  it("pluralises with an optional irregular form", () => {
    expect(plural(1, "stay")).toBe("1 stay");
    expect(plural(3, "stay")).toBe("3 stays");
    expect(plural(2, "night", "nights")).toBe("2 nights");
  });
});
