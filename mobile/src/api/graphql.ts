import { API_URL } from "../config";

/** Marks GraphQL documents for editor tooling; returns the query unchanged. */
export const gql = String.raw;

type GraphQLResponse<T> = { data?: T | null; errors?: { message: string }[] };

export class GraphQLRequestError extends Error {}

export async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/graphql`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw new GraphQLRequestError(`Couldn't reach Lightfoot at ${API_URL}. Check your connection and try again.`);
  }
  if (!response.ok) throw new GraphQLRequestError(`Lightfoot answered ${response.status}. Please try again.`);

  const body = (await response.json()) as GraphQLResponse<T>;
  if (body.errors?.length) throw new GraphQLRequestError(body.errors.map((error) => error.message).join(" "));
  if (!body.data) throw new GraphQLRequestError("Lightfoot sent an empty answer. Please try again.");
  return body.data;
}
