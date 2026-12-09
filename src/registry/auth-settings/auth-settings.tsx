import { useAuthConfig, useMe } from "@cyphix/auth-react";
import { KeyRound, ShieldCheck, User, Users } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { PasskeysCard } from "@/registry/auth-passkeys-card/auth-passkeys-card";
import { ProfileCard } from "@/registry/auth-profile-card/auth-profile-card";
import { UsersCard } from "@/registry/auth-users-card/auth-users-card";
import { SettingsLayout } from "@/registry/settings-layout/settings-layout";
import { SettingsNav, type SettingsNavProps } from "@/registry/settings-nav/settings-nav";

export type AuthSettingsSection = SettingsNavProps["sections"][number];

export interface AuthSettingsProps {
  children: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  basePath?: string;
  authenticationTo?: string;
  sections?: AuthSettingsSection[];
}

export function AuthSettings({
  children,
  title = "Settings",
  description = "Manage your account and sign-in methods.",
  basePath = "/settings",
  authenticationTo,
  sections = [],
}: AuthSettingsProps) {
  const { data: user } = useMe();
  const nav: AuthSettingsSection[] = [
    { to: `${basePath}/profile`, label: "Profile", icon: User },
    { to: `${basePath}/security`, label: "Security", icon: ShieldCheck },
    ...(authenticationTo ? [{ to: authenticationTo, label: "Authentication", icon: KeyRound, admin: true }] : []),
    { to: `${basePath}/users`, label: "Users", icon: Users, admin: true },
    ...sections,
  ];

  return (
    <SettingsLayout title={title} description={description} nav={<SettingsNav sections={nav} isAdmin={user?.role === "admin"} />}>
      {children}
    </SettingsLayout>
  );
}

export function AuthSettingsProfile(props: Omit<ComponentProps<typeof ProfileCard>, "user">) {
  const { data: user } = useMe();
  return user ? <ProfileCard {...props} key={user.id} user={user} /> : null;
}

export function AuthSettingsSecurity({
  children,
  showPasskeys,
}: { children?: ReactNode; showPasskeys?: boolean }) {
  const { data: config } = useAuthConfig();
  return (
    <div className="flex flex-col gap-6">
      {children}
      {(showPasskeys ?? config?.passkeys === true) && <PasskeysCard />}
    </div>
  );
}

export function AuthSettingsUsers({
  children,
  ...props
}: NonNullable<ComponentProps<typeof UsersCard>> & { children?: ReactNode }) {
  const { data: user } = useMe();
  if (user?.role !== "admin") return null;

  return (
    <div className="flex flex-col gap-6">
      <UsersCard {...props} />
      {children}
    </div>
  );
}
