import { describe, expect, it } from "vitest";
import { createLoginRouteOptions } from "./auth-routes";

describe("login route search", () => {
  const { validateSearch } = createLoginRouteOptions({ loginPath: "/sign-in" });

  it("preserves local paths, search and hash", () => {
    expect(validateSearch({ redirect: "/settings/users?page=2#list" }))
      .toEqual({ redirect: "/settings/users?page=2#list" });
  });

  it.each([
    "https://example.invalid",
    "//example.invalid",
    "/one/..//example.invalid",
    "/\\example.invalid",
    "/sign-in#top",
    "/one/../sign-in",
    "/sign-in/child",
    42,
  ])("rejects unsafe or looping targets: %s", (redirect) => {
    expect(validateSearch({ redirect })).toEqual({ redirect: undefined });
  });
});
