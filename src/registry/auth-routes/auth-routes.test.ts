import { AuthClient, type AuthUser } from "@/registry/default/lib/auth-client";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { authQueryKeys } from "@/registry/default/lib/auth-hooks";
import { createAuthRouteGuards, createLoginRouteOptions, createPasswordChangeRouteOptions } from "./auth-routes";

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

describe("required password change routes", () => {
  const pending: AuthUser = {
    id: 1, username: "alice", email: null, role: "user", disabled: false,
    hasPassword: true, mustChangePassword: true, passkeyCount: 0, oidcLinked: false,
    createdAt: "", updatedAt: "",
  };
  const destination = "/settings/users?page=2#list";
  const location = { href: destination };

  it("redirects pending sessions before authenticated routes load", async () => {
    const client = new AuthClient();
    vi.spyOn(client, "me").mockResolvedValue(pending);
    const options = { client, passwordChangePath: "/replace-password" };
    const guards = createAuthRouteGuards(options);
    const { beforeLoad } = createLoginRouteOptions(options);

    const redirect = { options: { to: "/replace-password", search: { redirect: destination } } };
    await expect(guards.authenticated({ location })).rejects.toMatchObject(redirect);
    await expect(beforeLoad({ search: { redirect: destination } })).rejects.toMatchObject(redirect);
  });

  it("redirects a pending dev auto-login session and caches it", async () => {
    const client = new AuthClient();
    vi.spyOn(client, "me").mockResolvedValue(null);
    vi.spyOn(client, "getConfig").mockResolvedValue({
      devAutoLogin: true, oidcMode: "disabled", oidcProviders: [], passwordLogin: true, passkeys: false,
    });
    vi.spyOn(client, "devLogin").mockResolvedValue(pending);
    const queryClient = new QueryClient();
    const guards = createAuthRouteGuards({ client });
    await expect(guards.authenticated({ location, context: { queryClient } }))
      .rejects.toMatchObject({ options: { to: "/change-password", search: { redirect: destination } } });
    expect(queryClient.getQueryData(authQueryKeys.me)).toEqual(pending);
  });

  it("only allows pending sessions, and resumes safe destinations after a change", async () => {
    const client = new AuthClient();
    const me = vi.spyOn(client, "me").mockResolvedValue(pending);
    const { beforeLoad, validateSearch } = createPasswordChangeRouteOptions({ client, fallbackPath: "/dashboard" });

    const search = validateSearch({ redirect: destination });
    expect(search.redirect).toBe(destination);
    expect(validateSearch({ redirect: "/one/../change-password#loop" }).redirect).toBeUndefined();
    expect(validateSearch({ redirect: "//example.com" }).redirect).toBeUndefined();
    await expect(beforeLoad({ search })).resolves.toEqual({ user: pending });

    me.mockResolvedValue({ ...pending, mustChangePassword: false });
    await expect(beforeLoad({ search }))
      .rejects.toMatchObject({ options: { href: destination } });
    await expect(beforeLoad({ search: { redirect: "/login?redirect=/change-password" } }))
      .rejects.toMatchObject({ options: { href: "/dashboard" } });

    me.mockResolvedValue(null);
    await expect(beforeLoad({ search }))
      .rejects.toMatchObject({ options: { to: "/login", search } });
  });
});
