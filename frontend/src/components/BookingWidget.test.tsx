import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi, type Routes, sentBodies } from "@/test/api";
import { journey, quote } from "@/test/fixtures";
import { AuthProvider } from "./AuthProvider";
import { BookingWidget } from "./BookingWidget";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const train = journey();
const car = journey({
  mode: "car",
  label: "Your own petrol car",
  summary: "Drive yourself (not booked through us)",
  ticketed: false,
  duration_minutes: 160,
  co2e_kg_trip: 87.4,
  price_trip: "0.00",
});

const TRIP = {
  stay: "maison-de-la-baie",
  origin: "paris",
  check_in: "2026-12-11",
  check_out: "2026-12-13",
  guests: 2,
  transport_mode: "train",
};
const BOOKED_NIGHTS = "Some of those nights are already booked. Try other dates.";

const signedOut: Routes = { "GET auth/me": () => ({ json: { user: null } }) };
const signedIn: Routes = { "GET auth/me": () => ({ json: { user: { id: 7, email: "ana@example.com", first_name: "Ana" } } }) };
// Like the API, every quote lists all the journeys, and the widget shows those.
const quoting: Routes = {
  "POST quote": (body) =>
    body?.guests === 3
      ? {
          json: quote({
            guests: 3,
            transport_mode: "car",
            journey: car,
            journeys: [train, car],
            transport_price: "0.00",
            total_price: "240.00",
          }),
        }
      : { json: quote({ journeys: [train, car] }) },
};

function renderWidget() {
  return render(
    <AuthProvider>
      <BookingWidget
        stay={{ slug: "maison-de-la-baie", name: "Maison de la Baie", pricePerNight: "120.00", maxGuests: 4 }}
        origin={{ slug: "paris", name: "Paris" }}
        initialGuests={2}
        initialJourneys={[train, car]}
        recommendedMode="train"
        defaultCheckIn="2026-12-11"
        defaultCheckOut="2026-12-13"
        today="2026-12-01"
        booked={[{ check_in: "2026-12-18", check_out: "2026-12-20" }]}
      />
    </AuthProvider>,
  );
}

beforeEach(() => {
  router.push.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BookingWidget", () => {
  it("quotes the trip and asks a signed-out traveller to sign in first", async () => {
    const fetchMock = mockApi({ ...signedOut, ...quoting });
    renderWidget();

    expect(await screen.findByText("€326.24")).toBeTruthy();
    expect(screen.getByText("85% lower footprint than a typical trip")).toBeTruthy();
    expect(screen.getByText("Already booked: 18 Dec – 20 Dec 2026")).toBeTruthy();
    expect(sentBodies(fetchMock, "POST", "quote")).toEqual([TRIP]);

    fireEvent.click(await screen.findByRole("button", { name: "Sign in to book" }));
    expect(router.push).toHaveBeenCalledWith("/login?next=%2F");
  });

  it("re-quotes when the trip changes, once for quick successive edits", async () => {
    const fetchMock = mockApi({ ...signedOut, ...quoting });
    renderWidget();
    await screen.findByText("€326.24");

    fireEvent.change(screen.getByLabelText("Travellers"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("radio", { name: /Your own petrol car/ }));

    // Driving yourself: no ticket to buy, so the total is just the stay.
    expect(await screen.findByText("Own transport")).toBeTruthy();
    expect(screen.getByText("Total").nextElementSibling?.textContent).toBe("€240.00");
    expect(sentBodies(fetchMock, "POST", "quote")).toEqual([TRIP, { ...TRIP, guests: 3, transport_mode: "car" }]);
  });

  it("explains why a trip can't be quoted, and won't book it", async () => {
    mockApi({ ...signedOut, "POST quote": () => ({ status: 400, json: { check_in: [BOOKED_NIGHTS] } }) });
    renderWidget();

    expect(await screen.findByText(BOOKED_NIGHTS)).toBeTruthy();
    expect(screen.getByLabelText("Check-in").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("button", { name: "Sign in to book" }).hasAttribute("disabled")).toBe(true);
  });

  it("books for a signed-in traveller, with the CSRF token, and opens their trips", async () => {
    const fetchMock = mockApi({
      ...signedIn,
      ...quoting,
      "POST bookings": () => ({ status: 201, json: { reference: "LF-ABC234" } }),
    });
    renderWidget();
    await screen.findByText("€326.24");

    fireEvent.click(screen.getByRole("button", { name: "Book stay + journey" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/trips?booked=LF-ABC234"));

    expect(sentBodies(fetchMock, "POST", "bookings")).toEqual([TRIP]);
    const [, init] = fetchMock.mock.calls.find(([input]) => String(input) === "/api/bookings")!;
    expect(new Headers(init?.headers).get("X-CSRFToken")).toBe("test-token");
  });

  it("shows why a booking failed and lets the traveller try again", async () => {
    mockApi({ ...signedIn, ...quoting, "POST bookings": () => ({ status: 400, json: { check_in: [BOOKED_NIGHTS] } }) });
    renderWidget();
    await screen.findByText("€326.24");

    fireEvent.click(screen.getByRole("button", { name: "Book stay + journey" }));

    expect(await screen.findByText(BOOKED_NIGHTS)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Book stay + journey" }).hasAttribute("disabled")).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });
});
