// Shapes of the queries in ./queries.ts (field names match the GraphQL schema).

export type Origin = { slug: string; name: string };

export type JourneySummary = {
  mode: string;
  label: string;
  duration_minutes: number;
  co2e_kg_per_person: number;
};

export type StayListItem = {
  slug: string;
  name: string;
  stay_type_label: string;
  landscape: string;
  tagline: string;
  region: string;
  area: string;
  price_per_night: string;
  eco_score: number;
  journey: JourneySummary | null;
};

export type StayPage = { count: number; results: StayListItem[] };

export type JourneyOption = {
  mode: string;
  label: string;
  summary: string;
  ticketed: boolean;
  duration_minutes: number;
  co2e_kg_trip: number;
  price_trip: string;
};

export type StayDetail = Omit<StayListItem, "journey"> & {
  description: string;
  host_name: string;
  host_note: string;
  max_guests: number;
  bedrooms: number;
  carbon_per_night_kg: number;
  station_name: string;
  last_mile_label: string;
  last_mile_km: number;
  features: { slug: string; name: string; description: string }[];
  origin: { name: string } | null;
  recommended_mode: string | null;
  journeys: JourneyOption[];
};

export type Sort = "time" | "carbon" | "eco" | "price";
