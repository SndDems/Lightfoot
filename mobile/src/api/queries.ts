// Every GraphQL document the app sends. The app asks for fewer fields than
// the website: a test validates these against backend/graphql_api/schema.graphql.
import { gql } from "./graphql";

export const ORIGINS_QUERY = gql`
  query Origins {
    catalog {
      origins {
        slug
        name
      }
    }
  }
`;

export const STAYS_QUERY = gql`
  query Stays($search: StaySearchInput!, $limit: Int!, $offset: Int!) {
    stays(search: $search, limit: $limit, offset: $offset) {
      count
      results {
        slug
        name
        stay_type_label
        landscape
        tagline
        region
        area
        price_per_night
        eco_score
        journey {
          mode
          label
          duration_minutes
          co2e_kg_per_person
        }
      }
    }
  }
`;

export const STAY_QUERY = gql`
  query Stay($slug: String!, $origin: String) {
    stay(slug: $slug, origin: $origin) {
      slug
      name
      stay_type_label
      landscape
      tagline
      description
      region
      area
      host_name
      host_note
      price_per_night
      max_guests
      bedrooms
      eco_score
      carbon_per_night_kg
      station_name
      last_mile_label
      last_mile_km
      features {
        slug
        name
        description
      }
      origin {
        name
      }
      recommended_mode
      journeys {
        mode
        label
        summary
        ticketed
        duration_minutes
        co2e_kg_trip
        price_trip
      }
    }
  }
`;
