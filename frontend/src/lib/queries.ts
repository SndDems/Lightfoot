// Every GraphQL document the web app sends. A test validates them all against
// the backend's committed schema (backend/graphql_api/schema.graphql).
import { gql } from "./graphql";

const ORIGIN_FIELDS = gql`
  fragment OriginFields on Origin {
    slug
    name
    country
    latitude
    longitude
  }
`;

const FEATURE_FIELDS = gql`
  fragment FeatureFields on Feature {
    slug
    name
    category
    description
    points
  }
`;

const JOURNEY_FIELDS = gql`
  fragment JourneyFields on Journey {
    mode
    label
    summary
    ticketed
    legs {
      mode
      label
      km
      minutes
    }
    distance_km
    duration_minutes
    co2e_kg_per_person
    co2e_kg_trip
    price_trip
  }
`;

/** Fields shared by search cards and stay pages (the `Stay` interface). Includes FeatureFields. */
const STAY_FIELDS = gql`
  fragment StayFields on Stay {
    slug
    name
    stay_type
    stay_type_label
    landscape
    tagline
    region
    area
    latitude
    longitude
    station_name
    price_per_night
    max_guests
    bedrooms
    eco_score
    features {
      ...FeatureFields
    }
  }
  ${FEATURE_FIELDS}
`;

const STAY_CARD_FIELDS = gql`
  fragment StayCardFields on StayCard {
    ...StayFields
    journey {
      ...JourneyFields
    }
  }
  ${STAY_FIELDS}
  ${JOURNEY_FIELDS}
`;

export const CATALOG_QUERY = gql`
  query Catalog {
    catalog {
      origins {
        ...OriginFields
      }
      features {
        ...FeatureFields
      }
      stay_types {
        value
        label
      }
      landscapes {
        value
        label
      }
    }
  }
  ${ORIGIN_FIELDS}
  ${FEATURE_FIELDS}
`;

export const METHODOLOGY_QUERY = gql`
  query Methodology {
    methodology {
      modes {
        mode
        label
        kg_per_km
        basis
        average_speed_kmh
        route_factor
        ticketed
      }
      last_mile {
        mode
        label
        kg_per_km
        basis
      }
      vehicle_seats
      conventional_night_kg
      baseline
    }
  }
`;

export const STAYS_QUERY = gql`
  query Stays($search: StaySearchInput!, $limit: Int!) {
    stays(search: $search, limit: $limit) {
      origin {
        ...OriginFields
      }
      guests
      sort
      count
      results {
        ...StayCardFields
      }
    }
  }
  ${ORIGIN_FIELDS}
  ${STAY_CARD_FIELDS}
`;

/** The home page in one round trip: closest stays, how many are within 4 hours, platform impact. */
export const HOME_QUERY = gql`
  query Home($origin: String!) {
    nearby: stays(search: { origin: $origin, sort: "time" }, limit: 6) {
      count
      results {
        ...StayCardFields
      }
    }
    within_four_hours: stays(search: { origin: $origin, max_minutes: 240 }, limit: 1) {
      count
    }
    impact {
      stays
      trips
      co2e_saved_kg
    }
  }
  ${STAY_CARD_FIELDS}
`;

export const STAY_QUERY = gql`
  query Stay($slug: String!, $origin: String, $guests: Int!) {
    stay(slug: $slug, origin: $origin, guests: $guests) {
      ...StayFields
      description
      host_name
      host_note
      station_latitude
      station_longitude
      last_mile_mode
      last_mile_label
      last_mile_km
      carbon_per_night_kg
      guests
      origin {
        ...OriginFields
      }
      journeys {
        ...JourneyFields
      }
      recommended_mode
      booked {
        check_in
        check_out
      }
    }
  }
  ${STAY_FIELDS}
  ${ORIGIN_FIELDS}
  ${JOURNEY_FIELDS}
`;

/** Just what metadata and share images need. */
export const STAY_SUMMARY_QUERY = gql`
  query StaySummary($slug: String!) {
    stay(slug: $slug) {
      slug
      name
      tagline
      stay_type_label
      region
      area
      eco_score
      price_per_night
    }
  }
`;

export const STAY_SLUGS_QUERY = gql`
  query StaySlugs($offset: Int!, $limit: Int!) {
    stays(limit: $limit, offset: $offset) {
      count
      results {
        slug
      }
    }
  }
`;
