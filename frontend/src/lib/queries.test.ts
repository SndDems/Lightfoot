// @vitest-environment node
// Contract test: every query the web app sends must be valid against the
// schema the backend commits. Renaming a field in Django fails this test.
import { readFileSync } from "node:fs";
import { buildSchema, parse, validate } from "graphql";
import { describe, expect, it } from "vitest";
import * as queries from "./queries";

const schema = buildSchema(
  readFileSync(new URL("../../../backend/graphql_api/schema.graphql", import.meta.url), "utf8"),
);

describe.each(Object.entries(queries))("%s", (_name, document) => {
  it("is valid against backend/graphql_api/schema.graphql", () => {
    expect(validate(schema, parse(document)).map((error) => error.message)).toEqual([]);
  });
});
