import type { AuthClient, AuthUser } from "@/registry/default/lib/auth-client";
import { requireAuthBeforeLoad, requireGuestBeforeLoad } from "@/registry/default/lib/auth-guards";
import { redirect, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { requireAdminBeforeLoad } from "@/registry/default/lib/auth-admin-guard";
import { LoginForm, type LoginFormProps } from "@/registry/default/ui/auth-login-form";

function safeRedirect(value: unknown, loginPath: string) {
  if (
    typeof value !== "string" || !value.startsWith("/") ||
    value.startsWith("//") || /[\\\s]/.test(value)
  ) return undefined;

  const origin = "https://app.invalid";
  const url = new URL(value, origin);
  const login = loginPath.replace(/\/$/, "");
  if (url.origin !== origin || url.pathname.startsWith("//") ||
    url.pathname === login || url.pathname.startsWith(`${login}/`)) return undefined;
  return url.pathname + url.search + url.hash;
}

export function createLoginRouteOptions({
  loginPath = "/login",
  fallbackPath = "/",
  client,
}: { loginPath?: string; fallbackPath?: string; client?: AuthClient } = {}) {
  return {
    validateSearch: (search: Record<string, unknown>) => ({
      redirect: safeRedirect(search.redirect, loginPath),
    }),
    beforeLoad: requireGuestBeforeLoad({ loginPath, fallbackPath, client }),
  };
}

export function createAuthRouteGuards({
  loginPath = "/login",
  profilePath = "/settings/profile",
  client,
}: { loginPath?: string; profilePath?: string; client?: AuthClient } = {}) {
  return {
    authenticated: requireAuthBeforeLoad({ loginPath, client }),
    settingsIndex: () => { throw redirect({ to: profilePath }); },
    admin: (args: Parameters<typeof requireAdminBeforeLoad>[0]) =>
      requireAdminBeforeLoad({ ...args, client: args.client ?? client, loginTo: loginPath, redirectTo: profilePath }),
  };
}

export interface AuthLoginPageProps extends Omit<LoginFormProps, "next" | "onSuccess"> {
  redirectTo?: string;
  fallbackPath?: string;
  loginPath?: string;
  banner?: ReactNode;
  onSignedIn?: (user: AuthUser) => void;
}

export function AuthLoginPage({
  redirectTo, fallbackPath = "/", loginPath = "/login", banner, onSignedIn,
  className = "w-full max-w-sm", ...props
}: AuthLoginPageProps) {
  const navigate = useNavigate();
  const next = safeRedirect(redirectTo, loginPath) ?? fallbackPath;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      {banner}
      <LoginForm
        {...props}
        className={className}
        next={next}
        onSuccess={(user) => {
          onSignedIn?.(user);
          void navigate({ href: next });
        }}
      />
    </main>
  );
}
