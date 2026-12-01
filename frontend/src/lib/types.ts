// Shapes returned by the Django API (see backend/*/serializers.py).

export type Origin = {
  slug: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
};

export type FeatureCategory =
  | "energy"
  | "water"
  | "food"
  | "waste"
  | "building"
  | "nature"
  | "community"
  | "mobility";

export type Feature = {
  slug: string;
  name: string;
  category: FeatureCategory;
  description: string;
  points: number;
};

export type Choice = { value: string; label: string };

export type Catalog = {
  origins: Origin[];
  features: Feature[];
  stay_types: Choice[];
  landscapes: Choice[];
};

export type TransportMode = "train" | "coach" | "ev" | "bike" | "car";
export type LastMileMode = "walk" | "bike" | "pickup" | "bus";

export type Leg = {
  mode: TransportMode | LastMileMode;
  label: string;
  km: number;
  minutes: number;
};

export type Journey = {
  mode: TransportMode;
  label: string;
  summary: string;
  ticketed: boolean;
  legs: Leg[];
  distance_km: number;
  duration_minutes: number;
  co2e_kg_per_person: number;
  co2e_kg_trip: number;
  price_trip: string;
};

export type StayType =
  | "cabin"
  | "treehouse"
  | "farmstay"
  | "guesthouse"
  | "yurt"
  | "houseboat"
  | "chalet"
  | "caravan"
  | "cottage"
  | "mill";

export type Landscape = "mountains" | "coast" | "forest" | "countryside" | "river";

export type StayCardData = {
  slug: string;
  name: string;
  stay_type: StayType;
  stay_type_label: string;
  landscape: Landscape;
  tagline: string;
  region: string;
  area: string;
  latitude: number;
  longitude: number;
  station_name: string;
  price_per_night: string;
  max_guests: number;
  bedrooms: number;
  eco_score: number;
  features: Feature[];
  journey: Journey | null;
};

export type StayList = {
  origin: Origin | null;
  guests: number;
  sort: string;
  count: number;
  results: StayCardData[];
};

export type BookedRange = { check_in: string; check_out: string };

export type StayDetail = Omit<StayCardData, "journey"> & {
  description: string;
  host_name: string;
  host_note: string;
  station_latitude: number;
  station_longitude: number;
  last_mile_mode: LastMileMode;
  last_mile_label: string;
  last_mile_km: number;
  carbon_per_night_kg: number;
  guests: number;
  origin: Origin | null;
  journeys: Journey[];
  recommended_mode: TransportMode | null;
  booked: BookedRange[];
};

export type Footprint = {
  transport_kg: number;
  stay_kg: number;
  total_kg: number;
  baseline_kg: number;
  saved_kg: number;
  saved_pct: number;
};

export type Quote = {
  stay: string;
  origin: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  transport_mode: TransportMode;
  journey: Journey;
  journeys: Journey[];
  stay_price: string;
  transport_price: string;
  total_price: string;
  footprint: Footprint;
};

export type Booking = {
  reference: string;
  status: "confirmed" | "cancelled";
  stay: {
    slug: string;
    name: string;
    stay_type: StayType;
    landscape: Landscape;
    region: string;
    area: string;
  };
  origin: { slug: string; name: string };
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  transport_mode: TransportMode;
  transport_label: string;
  journey_summary: string;
  journey_minutes: number;
  stay_price: string;
  transport_price: string;
  total_price: string;
  transport_co2e_kg: number;
  stay_co2e_kg: number;
  total_co2e_kg: number;
  baseline_co2e_kg: number;
  saved_co2e_kg: number;
  can_cancel: boolean;
  created_at: string;
};

export type BookingList = {
  summary: { trips: number; co2e_kg: number; co2e_saved_kg: number };
  results: Booking[];
};

export type User = { id: number; email: string; first_name: string };

export type Methodology = {
  modes: {
    mode: TransportMode;
    label: string;
    kg_per_km: number;
    basis: string;
    average_speed_kmh: [number, number];
    route_factor: number;
    ticketed: boolean;
  }[];
  last_mile: { mode: LastMileMode; label: string; kg_per_km: number; basis: string }[];
  vehicle_seats: number;
  conventional_night_kg: number;
  baseline: string;
};

export type Impact = { stays: number; trips: number; co2e_saved_kg: number };
