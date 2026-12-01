import type { Journey, Quote, StayCardData } from "@/lib/types";

export function quote(overrides: Partial<Quote> = {}): Quote {
  const train = journey();
  return {
    stay: "maison-de-la-baie",
    origin: "paris",
    check_in: "2026-12-11",
    check_out: "2026-12-13",
    nights: 2,
    guests: 2,
    transport_mode: "train",
    journey: train,
    journeys: [train],
    stay_price: "240.00",
    transport_price: "86.24",
    total_price: "326.24",
    footprint: { transport_kg: 9.6, stay_kg: 9.4, total_kg: 19, baseline_kg: 127.4, saved_kg: 108.4, saved_pct: 85 },
    ...overrides,
  };
}

export function journey(overrides: Partial<Journey> = {}): Journey {
  return {
    mode: "train",
    label: "Train",
    summary: "Train to Noyelles-sur-Mer, then cycle on bikes lent by the host (7 km)",
    ticketed: true,
    legs: [
      { mode: "train", label: "Train to Noyelles-sur-Mer", km: 196, minutes: 112 },
      { mode: "bike", label: "Cycle on bikes lent by the host", km: 7, minutes: 35 },
    ],
    distance_km: 203,
    duration_minutes: 135,
    co2e_kg_per_person: 2.4,
    co2e_kg_trip: 9.6,
    price_trip: "86.24",
    ...overrides,
  };
}

export function stayCard(overrides: Partial<StayCardData> = {}): StayCardData {
  return {
    slug: "maison-de-la-baie",
    name: "Maison de la Baie",
    stay_type: "guesthouse",
    stay_type_label: "Guesthouse",
    landscape: "coast",
    tagline: "Salt marshes, seals and slow breakfasts by the bay.",
    region: "Hauts-de-France",
    area: "Baie de Somme",
    latitude: 50.18,
    longitude: 1.63,
    station_name: "Noyelles-sur-Mer",
    price_per_night: "120.00",
    max_guests: 4,
    bedrooms: 2,
    eco_score: 72,
    features: [],
    journey: journey(),
    ...overrides,
  };
}
