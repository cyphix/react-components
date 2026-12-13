import { AuthClient, type AuthUser } from "@/registry/default/lib/auth-client";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { createAuthRouteGuards, createLoginRouteOptions } from "./auth-routes";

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

describe("configured auth client", () => {
  it("uses the app client for guest, authenticated, and admin session lookups", async () => {
    const client = new AuthClient("/api/session");
    const user: AuthUser = {
      id: 1, username: "admin", email: null, role: "admin", disabled: false,
      hasPassword: true, passkeyCount: 0, oidcLinked: false,
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    };
    const me = vi.spyOn(client, "me").mockResolvedValue(user);
    const { beforeLoad } = createLoginRouteOptions({ client, fallbackPath: "/dashboard" });
    const guards = createAuthRouteGuards({ client });
    const location = { href: "/settings/users" };

    await expect(beforeLoad({ search: {} })).rejects.toMatchObject({ options: { to: "/dashboard" } });
    expect(me).toHaveBeenCalledTimes(1);
    await expect(guards.authenticated({ location })).resolves.toEqual({ user });
    expect(me).toHaveBeenCalledTimes(2);
    await expect(guards.admin({ location, context: { queryClient: new QueryClient() } })).resolves.toBeUndefined();
    expect(me).toHaveBeenCalledTimes(3);
  });
});
