import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Linking } from "react-native";
import SearchScreen from "../../app/index";
import StayScreen from "../../app/stays/[slug]";
import type { JourneyOption, StayDetail, StayListItem } from "../api/types";

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);

// ── A fake GraphQL API ──────────────────────────────────────────────────────

type Variables = Record<string, unknown>;
type Handler = (operation: string, variables: Variables) => { data?: unknown; errors?: { message: string }[] };

const fetchMock = jest.fn();
global.fetch = fetchMock;

function serve(handler: Handler) {
  fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    const operation = /query (\w+)/.exec(query)![1];
    const body = handler(operation, variables);
    return { ok: true, status: 200, json: async () => body };
  });
}

/** Variables of every request for one operation, in order. */
function requests(operation: string): Variables[] {
  return fetchMock.mock.calls
    .map(([, init]) => JSON.parse(String(init.body)))
    .filter(({ query }) => query.includes(`query ${operation}`))
    .map(({ variables }) => variables);
}

const ORIGINS = [
  { slug: "lyon", name: "Lyon" },
  { slug: "paris", name: "Paris" },
];
const TOTAL_STAYS = 16;

function stay(i: number): StayListItem {
  return {
    slug: `stay-${i}`,
    name: `Stay ${i}`,
    stay_type_label: "Cabin",
    landscape: "forest",
    tagline: "A quiet place.",
    region: "Burgundy",
    area: "Morvan",
    price_per_night: "90.00",
    eco_score: 60,
    journey: { mode: "train", label: "Train", duration_minutes: 100 + i, co2e_kg_per_person: 1.2 },
  };
}

const searchApi: Handler = (operation, variables) => {
  if (operation === "Origins") return { data: { catalog: { origins: ORIGINS } } };
  const offset = variables.offset as number;
  const size = Math.min(variables.limit as number, TOTAL_STAYS - offset);
  return { data: { stays: { count: TOTAL_STAYS, results: Array.from({ length: size }, (_, i) => stay(offset + i)) } } };
};

function renderScreen(element: ReactElement) {
  // gcTime: Infinity schedules no cache-expiry timers, which would keep Jest running for 5 minutes.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

beforeEach(() => {
  fetchMock.mockReset();
  mockPush.mockReset();
});

// ── Search ──────────────────────────────────────────────────────────────────

describe("Search screen", () => {
  it("lists the stays within reach of Paris and opens one", async () => {
    serve(searchApi);
    await renderScreen(<SearchScreen />);

    expect(await screen.findByText("16 stays within reach of Paris")).toBeTruthy();
    expect(requests("Stays")).toEqual([{ search: { origin: "paris", sort: "time" }, limit: 10, offset: 0 }]);

    await fireEvent.press(screen.getByText("Stay 3"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/stays/[slug]", params: { slug: "stay-3", origin: "paris" } });
  });

  it("searches again when the city or the sort order changes", async () => {
    serve(searchApi);
    await renderScreen(<SearchScreen />);
    await screen.findByText("16 stays within reach of Paris");

    await fireEvent.press(screen.getByText("Lyon"));
    expect(await screen.findByText("16 stays within reach of Lyon")).toBeTruthy();
    await fireEvent.press(screen.getByText("Lowest carbon"));

    await waitFor(() =>
      expect(requests("Stays").map(({ search }) => search)).toEqual([
        { origin: "paris", sort: "time" },
        { origin: "lyon", sort: "time" },
        { origin: "lyon", sort: "carbon" },
      ]),
    );
  });

  it("loads the next page at the end of the list, and stops when everything is loaded", async () => {
    serve(searchApi);
    await renderScreen(<SearchScreen />);
    await screen.findByText("Stay 0");

    await fireEvent(screen.getByTestId("stay-list"), "endReached");
    await waitFor(() => expect(requests("Stays").map(({ offset }) => offset)).toEqual([0, 10]));

    await fireEvent(screen.getByTestId("stay-list"), "endReached");
    expect(requests("Stays")).toHaveLength(2); // all 16 loaded: no third request
  });

  it("explains a failed search and retries on request", async () => {
    let fail = true;
    serve((operation, variables) =>
      operation === "Stays" && fail ? { errors: [{ message: "Unknown starting point “paris”." }] } : searchApi(operation, variables),
    );
    await renderScreen(<SearchScreen />);

    expect(await screen.findByText("Unknown starting point “paris”.")).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByText("Try again"));
    expect(await screen.findByText("16 stays within reach of Paris")).toBeTruthy();
  });
});

// ── Stay ────────────────────────────────────────────────────────────────────

function journey(overrides: Partial<JourneyOption>): JourneyOption {
  return {
    mode: "train",
    label: "Train",
    summary: "Train to Noyelles-sur-Mer, then bikes lent by the host (7 km)",
    ticketed: true,
    duration_minutes: 158,
    co2e_kg_trip: 8.9,
    price_trip: "81.46",
    ...overrides,
  };
}

const MAISON: StayDetail = {
  slug: "maison-de-la-baie",
  name: "Maison de la Baie",
  stay_type_label: "Guesthouse",
  landscape: "coast",
  tagline: "Salt marshes, seals and slow breakfasts by the bay.",
  description: "A brick fisherman's house.\n\nFive rooms facing the bay.",
  region: "Hauts-de-France",
  area: "Baie de Somme",
  host_name: "Hélène",
  host_note: "Bring binoculars.",
  price_per_night: "125.00",
  max_guests: 5,
  bedrooms: 3,
  eco_score: 72,
  carbon_per_night_kg: 4.7,
  station_name: "Noyelles-sur-Mer",
  last_mile_label: "Bikes lent by the host",
  last_mile_km: 7,
  features: [{ slug: "car-free", name: "Car-free welcome", description: "Bikes to borrow." }],
  origin: { name: "Lyon" },
  recommended_mode: "train",
  journeys: [
    journey({}),
    journey({ mode: "car", label: "Your own petrol car", ticketed: false, co2e_kg_trip: 79, price_trip: "0.00" }),
  ],
};

describe("Stay screen", () => {
  it("shows the stay and every way to get there from the chosen city", async () => {
    mockParams = { slug: "maison-de-la-baie", origin: "lyon" };
    serve(() => ({ data: { stay: MAISON } }));
    await renderScreen(<StayScreen />);

    expect(await screen.findByText("Maison de la Baie")).toBeTruthy();
    expect(requests("Stay")).toEqual([{ slug: "maison-de-la-baie", origin: "lyon" }]);
    expect(screen.getByText("Getting there from Lyon")).toBeTruthy();
    expect(screen.getByText("Recommended")).toBeTruthy();
    expect(screen.getByText("For comparison: not booked")).toBeTruthy();
    expect(screen.getByText("Five rooms facing the bay.")).toBeTruthy();
  });

  it("hands over to the website to book, with the same departure city", async () => {
    mockParams = { slug: "maison-de-la-baie", origin: "lyon" };
    serve(() => ({ data: { stay: MAISON } }));
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderScreen(<StayScreen />);

    await fireEvent.press(await screen.findByText("Book on the web"));
    expect(openURL).toHaveBeenCalledWith("http://localhost:3000/stays/maison-de-la-baie?from=lyon");
  });

  it("says so when the stay is no longer published", async () => {
    mockParams = { slug: "gone" };
    serve(() => ({ data: { stay: null } }));
    await renderScreen(<StayScreen />);

    expect(await screen.findByText("This stay isn't available any more.")).toBeTruthy();
    expect(requests("Stay")).toEqual([{ slug: "gone", origin: "paris" }]); // default city
  });
});
