import type { AuthClient, AuthUser } from "@/registry/default/lib/auth-client";
import { requireAuthBeforeLoad, requireGuestBeforeLoad, requirePasswordChangeBeforeLoad, safeAuthRedirect } from "@/registry/default/lib/auth-guards";
import { redirect, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { requireAdminBeforeLoad } from "@/registry/default/lib/auth-admin-guard";
import { LoginForm, type LoginFormProps } from "@/registry/default/ui/auth-login-form";

type AuthRouteOptions = {
  loginPath?: string;
  passwordChangePath?: string;
  fallbackPath?: string;
  client?: AuthClient;
};

export function createLoginRouteOptions({
  loginPath = "/login",
  passwordChangePath = "/change-password",
  fallbackPath = "/",
  client,
}: AuthRouteOptions = {}) {
  return {
    validateSearch: (search: Record<string, unknown>) => ({
      redirect: safeAuthRedirect(search.redirect, loginPath, passwordChangePath),
    }),
    beforeLoad: requireGuestBeforeLoad({ loginPath, passwordChangePath, fallbackPath, client }),
  };
}

export function createPasswordChangeRouteOptions({
  loginPath = "/login",
  passwordChangePath = "/change-password",
  fallbackPath = "/",
  client,
}: AuthRouteOptions = {}) {
  return {
    validateSearch: (search: Record<string, unknown>) => ({
      redirect: safeAuthRedirect(search.redirect, loginPath, passwordChangePath),
    }),
    beforeLoad: requirePasswordChangeBeforeLoad({ loginPath, passwordChangePath, fallbackPath, client }),
  };
}

export function createAuthRouteGuards({
  loginPath = "/login",
  passwordChangePath = "/change-password",
  profilePath = "/settings/profile",
  client,
}: Omit<AuthRouteOptions, "fallbackPath"> & { profilePath?: string } = {}) {
  return {
    authenticated: requireAuthBeforeLoad({ loginPath, passwordChangePath, client }),
    settingsIndex: () => { throw redirect({ to: profilePath }); },
    admin: (args: Parameters<typeof requireAdminBeforeLoad>[0]) =>
      requireAdminBeforeLoad({ ...args, client: args.client ?? client, loginTo: loginPath, redirectTo: profilePath }),
  };
}

export interface AuthLoginPageProps extends Omit<LoginFormProps, "next" | "onSuccess"> {
  redirectTo?: string;
  fallbackPath?: string;
  loginPath?: string;
  passwordChangePath?: string;
  banner?: ReactNode;
  onSignedIn?: (user: AuthUser) => void;
}

export function AuthLoginPage({
  redirectTo, fallbackPath = "/", loginPath = "/login", passwordChangePath = "/change-password", banner, onSignedIn,
  className = "w-full max-w-sm", ...props
}: AuthLoginPageProps) {
  const navigate = useNavigate();
  const next = safeAuthRedirect(redirectTo, loginPath, passwordChangePath) ?? fallbackPath;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      {banner}
      <LoginForm
        {...props}
        className={className}
        next={next}
        onSuccess={(user) => {
          onSignedIn?.(user);
          if (user.mustChangePassword) {
            void navigate({ to: passwordChangePath, search: { redirect: next }, replace: true });
            return;
          }
          void navigate({ href: next });
        }}
      />
    </main>
  );
}
