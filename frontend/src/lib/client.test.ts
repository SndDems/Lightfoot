import { describe, expect, it } from "vitest";
import { ApiError, readErrors } from "./client";

describe("readErrors", () => {
  it("splits Django REST Framework errors into field and general messages", () => {
    const error = new ApiError(400, {
      email: ["An account with this email already exists."],
      detail: "Check the form.",
    });
    expect(readErrors(error)).toEqual({
      fields: { email: "An account with this email already exists." },
      general: "Check the form.",
    });
  });

  it("explains rate limiting and network failures", () => {
    expect(readErrors(new ApiError(429, null)).general).toMatch(/Too many attempts/);
    expect(readErrors(new TypeError("Failed to fetch")).general).toMatch(/connection/);
  });

  it("never leaves the user without a message", () => {
    expect(readErrors(new ApiError(500, null))).toEqual({
      fields: {},
      general: "Something went wrong. Please try again.",
    });
  });
});
