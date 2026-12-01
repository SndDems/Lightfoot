/**
 * @jest-environment node
 *
 * Contract test: the app's queries must be valid against the schema the
 * backend commits, so a breaking API change fails CI, not a release.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildSchema, parse, validate } from "graphql";
import * as queries from "../api/queries";

const schema = buildSchema(readFileSync(resolve(__dirname, "../../../backend/graphql_api/schema.graphql"), "utf8"));

describe.each(Object.entries(queries))("%s", (_name, document) => {
  it("is valid against backend/graphql_api/schema.graphql", () => {
    expect(validate(schema, parse(document)).map((error) => error.message)).toEqual([]);
  });
});
