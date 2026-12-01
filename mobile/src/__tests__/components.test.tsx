import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type { JourneyOption, StayListItem } from "../api/types";
import { JourneyList } from "../components/JourneyList";
import { StayRow } from "../components/StayRow";

const stay: StayListItem = {
  slug: "maison-de-la-baie",
  name: "Maison de la Baie",
  stay_type_label: "Guesthouse",
  landscape: "coast",
  tagline: "Salt marshes, seals and slow breakfasts by the bay.",
  region: "Hauts-de-France",
  area: "Baie de Somme",
  price_per_night: "120.00",
  eco_score: 72,
  journey: { mode: "train", label: "Train", duration_minutes: 135, co2e_kg_per_person: 2.4 },
};

describe("StayRow", () => {
  it("shows the stay, its recommended journey and price, and opens it on press", async () => {
    const onPress = jest.fn();
    await render(<StayRow stay={stay} onPress={onPress} />);

    expect(screen.getByText("Maison de la Baie")).toBeTruthy();
    expect(screen.getByText("2h 15 by train")).toBeTruthy();
    expect(screen.getByText("2.4 kg CO₂e each way")).toBeTruthy();
    expect(screen.getByText("€120")).toBeTruthy();
    expect(screen.getByLabelText("Eco score 72 out of 100")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("JourneyList", () => {
  const journeys: JourneyOption[] = [
    { mode: "train", label: "Train", summary: "Train, then bikes", ticketed: true, duration_minutes: 135, co2e_kg_trip: 9.6, price_trip: "86.24" },
    { mode: "car", label: "Your own petrol car", summary: "Drive yourself", ticketed: false, duration_minutes: 160, co2e_kg_trip: 87.4, price_trip: "0.00" },
  ];

  it("flags the recommended journey and the ones we don't sell", async () => {
    await render(<JourneyList journeys={journeys} recommended="train" />);

    const train = screen.getByTestId("journey-train");
    expect(within(train).getByText("Recommended")).toBeTruthy();
    expect(within(train).getByText("€86 return, booked with the stay")).toBeTruthy();

    const car = screen.getByTestId("journey-car");
    expect(within(car).queryByText("Recommended")).toBeNull();
    expect(within(car).getByText("For comparison: not booked")).toBeTruthy();
  });
});
