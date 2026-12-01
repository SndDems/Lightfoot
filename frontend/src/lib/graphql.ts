// Server-side GraphQL client: Server Components query Django's /api/graphql directly.

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

/** Marks GraphQL documents for editor tooling; returns the query unchanged. */
export const gql = String.raw;

type GraphQLResponse<T> = { data?: T | null; errors?: { message: string; extensions?: Record<string, unknown> }[] };

export class GraphQLRequestError extends Error {
  constructor(public errors: NonNullable<GraphQLResponse<unknown>["errors"]>) {
    super(errors.map((error) => error.message).join("; "));
  }
}

export async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(new URL("/api/graphql", API_URL), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    });
  } catch (cause) {
    // Next.js aborts in-flight work it no longer needs; let that pass through.
    if (cause instanceof Error && cause.name === "AbortError") throw cause;
    throw new Error(`Couldn't reach the Lightfoot API at ${API_URL}. Is the Django server running?`, { cause });
  }
  if (!response.ok) throw new Error(`The API answered ${response.status} to a GraphQL query.`);

  const body = (await response.json()) as GraphQLResponse<T>;
  if (body.errors?.length) throw new GraphQLRequestError(body.errors);
  if (!body.data) throw new Error("The API returned no data for a GraphQL query.");
  return body.data;
}
