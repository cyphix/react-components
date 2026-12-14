import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

import { type AuthClient, type AuthUser, defaultAuthClient } from "@/registry/default/lib/auth-client";
import { authQueryKeys, meQueryOptions } from "@/registry/default/lib/auth-hooks";

function resolveQueryClient(
  explicit: QueryClient | undefined,
  context: unknown
): QueryClient | undefined {
  if (explicit) return explicit;
  const candidate = (context as { queryClient?: unknown } | undefined)
    ?.queryClient;
  return candidate && typeof (candidate as QueryClient).fetchQuery === "function"
    ? (candidate as QueryClient)
    : undefined;
}

function loadMe(
  client: AuthClient,
  qc: QueryClient | undefined
): Promise<AuthUser | null> {
  return qc ? qc.fetchQuery(meQueryOptions(client)) : client.me();
}

export function safeAuthRedirect(value: unknown, ...blockedPaths: string[]) {
  if (
    typeof value !== "string" || !value.startsWith("/") ||
    value.startsWith("//") || /[\\\s]/.test(value)
  ) return undefined;

  const origin = "https://app.invalid";
  const url = new URL(value, origin);
  if (url.origin !== origin || url.pathname.startsWith("//") ||
    blockedPaths.some((path) => {
      const blocked = path.replace(/\/$/, "");
      return url.pathname === blocked || url.pathname.startsWith(`${blocked}/`);
    })) return undefined;
  return url.pathname + url.search + url.hash;
}

function redirectToPasswordChange(
  passwordChangePath: string,
  loginPath: string,
  destination: unknown,
): never {
  throw redirect({
    to: passwordChangePath,
    search: { redirect: safeAuthRedirect(destination, loginPath, passwordChangePath) },
    replace: true,
  } as never);
}

export interface RequireAuthOptions {
  client?: AuthClient;
  /** SPA route of the login page. Default "/login". */
  loginPath?: string;
  /** SPA route for users replacing an initial password. Default "/change-password". */
  passwordChangePath?: string;
  /**
   * Resolve the session through this QueryClient's cache (`authQueryKeys.me`,
   * 60 s staleTime) instead of a fresh GET /me per call. When omitted, a
   * `queryClient` found in the TanStack Router route context is used;
   * otherwise every call fetches.
   */
  queryClient?: QueryClient;
}

export interface RequireAuthContext {
  user: AuthUser;
}

/**
 * TanStack Router `beforeLoad` guard for authenticated layout routes.
 *
 * Resolution order:
 * 1. Existing session -> continue or redirect to the required password change.
 * 2. Dev auto-login (when the backend advertises it) -> silent admin session.
 * 3. Required-OIDC mode -> full-page redirect straight to the provider,
 *    bypassing the login page.
 * 4. Otherwise -> redirect to the login page with `?redirect=` back-link.
 */
export function requireAuthBeforeLoad(options: RequireAuthOptions = {}) {
  const client = options.client ?? defaultAuthClient;
  const loginPath = options.loginPath ?? "/login";
  const passwordChangePath = options.passwordChangePath ?? "/change-password";

  return async ({
    location,
    context,
  }: {
    location: { href: string };
    context?: unknown;
  }): Promise<RequireAuthContext> => {
    const qc = resolveQueryClient(options.queryClient, context);
    const user = await loadMe(client, qc);
    if (user) {
      if (user.mustChangePassword) {
        redirectToPasswordChange(passwordChangePath, loginPath, location.href);
      }
      return { user };
    }

    const config = await client.getConfig();

    if (config.devAutoLogin) {
      let devUser: AuthUser | undefined;
      try {
        devUser = await client.devLogin();
      } catch {
        // fall through to the regular flows
      }
      if (devUser) {
        qc?.setQueryData(authQueryKeys.me, devUser);
        if (devUser.mustChangePassword) {
          redirectToPasswordChange(passwordChangePath, loginPath, location.href);
        }
        return { user: devUser };
      }
    }

    if (config.oidcMode === "required" && config.oidcProviders.length > 0) {
      const providerId = config.oidcProviders[0]?.id;
      if (providerId !== undefined) {
        window.location.assign(client.oidcStartUrl(providerId, location.href));
        // Halt route resolution while the browser navigates away.
        await new Promise(() => undefined);
      }
    }

    // loginPath is dynamic, so this cannot be statically typed against the
    // consumer's route tree.
    const target = {
      to: loginPath,
      search: { redirect: location.href },
    };
    throw redirect(target as never);
  };
}

export interface RequireGuestOptions {
  client?: AuthClient;
  /** SPA route of the login page — ?redirect= targets under it are rejected (loop guard). Default "/login". */
  loginPath?: string;
  passwordChangePath?: string;
  /** Where authenticated users go when ?redirect= is absent or invalid. Default "/". */
  fallbackPath?: string;
  /** Search param carrying the post-login target. Default "redirect". */
  redirectParam?: string;
  /**
   * Resolve the session through this QueryClient's cache (`authQueryKeys.me`,
   * 60 s staleTime) instead of a fresh GET /me per call. When omitted, a
   * `queryClient` found in the TanStack Router route context is used;
   * otherwise every call fetches.
   */
  queryClient?: QueryClient;
}

/**
 * TanStack Router `beforeLoad` guard for guest-only routes (the login page).
 *
 * Resolution order:
 * 1. No session -> render the route.
 * 2. Existing session -> redirect to the `?redirect=` search param when it is
 *    a same-site path outside the login page, otherwise to `fallbackPath`.
 *
 * Deliberately does not trigger dev auto-login or OIDC-required redirects:
 * unauthenticated users must be able to reach the login page (e.g. to sign in
 * as a different user after logout).
 */
export function requireGuestBeforeLoad(options: RequireGuestOptions = {}) {
  const client = options.client ?? defaultAuthClient;
  const loginPath = options.loginPath ?? "/login";
  const passwordChangePath = options.passwordChangePath ?? "/change-password";
  const fallbackPath = options.fallbackPath ?? "/";
  const redirectParam = options.redirectParam ?? "redirect";

  return async ({
    search,
    context,
  }: {
    search: Record<string, unknown>;
    context?: unknown;
  }): Promise<void> => {
    const qc = resolveQueryClient(options.queryClient, context);
    const user = await loadMe(client, qc);
    if (!user) {
      return;
    }
    const raw = search[redirectParam];
    if (user.mustChangePassword) {
      redirectToPasswordChange(passwordChangePath, loginPath,
        safeAuthRedirect(raw, loginPath, passwordChangePath) ?? fallbackPath);
    }
    const target = typeof raw === "string" ? raw : undefined;
    throw redirect({ to: safeGuestTarget(target, loginPath, fallbackPath) } as never);
  };
}

export function requirePasswordChangeBeforeLoad({
  client = defaultAuthClient,
  loginPath = "/login",
  passwordChangePath = "/change-password",
  fallbackPath = "/",
  queryClient,
}: RequireAuthOptions & { fallbackPath?: string } = {}) {
  return async ({
    search,
    context,
  }: {
    search: Record<string, unknown>;
    context?: unknown;
  }): Promise<RequireAuthContext> => {
    const qc = resolveQueryClient(queryClient, context);
    const user = await loadMe(client, qc);
    const target = safeAuthRedirect(search.redirect, loginPath, passwordChangePath);
    if (!user) {
      throw redirect({ to: loginPath, search: { redirect: target }, replace: true } as never);
    }
    if (!user.mustChangePassword) {
      throw redirect({ href: target ?? fallbackPath, replace: true });
    }
    return { user };
  };
}

// safeGuestTarget only allows same-site absolute paths outside the login page
// itself — same rules as the backend's safeNextPath for post-login redirects.
function safeGuestTarget(
  target: string | undefined,
  loginPath: string,
  fallbackPath: string
): string {
  if (
    !target ||
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target === loginPath ||
    target.startsWith(`${loginPath}/`) ||
    target.startsWith(`${loginPath}?`)
  ) {
    return fallbackPath;
  }
  return target;
}
