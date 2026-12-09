import type { Meta, StoryObj } from "@storybook/react-vite";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { Archive } from "lucide-react";
import { createContext, useContext, useMemo } from "react";
import { expect } from "storybook/test";
import { BackupSettings } from "@/registry/backup-settings/backup-settings";
import { AuthSettings, AuthSettingsProfile, AuthSettingsSecurity, AuthSettingsUsers, type AuthSettingsProps } from "./auth-settings";

type SettingsArgs = Omit<AuthSettingsProps, "children">;
const SettingsArgsContext = createContext<SettingsArgs>({});

function SettingsOutlet() {
  const args = useContext(SettingsArgsContext);
  return <AuthSettings {...args}><Outlet /></AuthSettings>;
}

function RoutedSettings({ args, initialSection }: { args: SettingsArgs; initialSection: string }) {
  const { basePath = "/settings", authenticationTo, sections } = args;
  const backupTo = sections?.find(({ label }) => label === "Backup")?.to;
  const router = useMemo(() => {
    const root = createRootRoute({ component: SettingsOutlet });
    const routes = [
      createRoute({ getParentRoute: () => root, path: `${basePath}/profile`, component: AuthSettingsProfile }),
      createRoute({ getParentRoute: () => root, path: `${basePath}/security`, component: AuthSettingsSecurity }),
      createRoute({ getParentRoute: () => root, path: `${basePath}/users`, component: AuthSettingsUsers }),
    ];
    const extraRoutes = [
      ...(authenticationTo ? [createRoute({
        getParentRoute: () => root,
        path: authenticationTo,
        component: () => <p>Identity providers are configured by the host app.</p>,
      })] : []),
      ...(backupTo ? [createRoute({ getParentRoute: () => root, path: backupTo, component: BackupSettings })] : []),
    ];
    return createRouter({
      routeTree: root.addChildren([...routes, ...extraRoutes]),
      history: createMemoryHistory({ initialEntries: [`${basePath}/${initialSection}`] }),
    });
  }, [basePath, authenticationTo, backupTo, initialSection]);

  return (
    <SettingsArgsContext.Provider value={args}>
      <RouterProvider router={router} />
    </SettingsArgsContext.Provider>
  );
}

const meta = {
  title: "Cyphix/Auth Settings",
  component: AuthSettings,
  tags: ["autodocs"],
  args: {
    title: "Settings",
    description: "Manage your account and sign-in methods.",
    basePath: "/settings",
    authenticationTo: "/settings/authentication",
    sections: [{ to: "/settings/backup", label: "Backup", icon: Archive, admin: true }],
    children: <AuthSettingsProfile />,
  },
  argTypes: {
    title: { control: "text" },
    description: { control: "text" },
    basePath: { control: "text" },
    authenticationTo: { control: "text" },
    sections: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof AuthSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Profile: Story = {
  render: ({ children: _children, ...args }) => <RoutedSettings args={args} initialSection="profile" />,
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("link", { name: "Backup" })).toHaveAttribute("href", "/settings/backup");
    const username = await canvas.findByLabelText("Username");
    await userEvent.clear(username);
    await userEvent.type(username, "demo-admin");
    await expect(username).toHaveValue("demo-admin");
    await userEvent.click(canvas.getByRole("link", { name: "Security" }));
    await expect(await canvas.findByText("Laptop")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Security" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(canvas.getByRole("link", { name: "Users" }));
    await expect(await canvas.findByText("alice", { exact: true })).toBeVisible();
    await userEvent.click(canvas.getByRole("link", { name: "Backup" }));
    await expect(await canvas.findByRole("button", { name: "Export backup" })).toBeVisible();
    await userEvent.click(canvas.getByRole("link", { name: "Profile" }));
    await expect(await canvas.findByLabelText("Username")).toBeVisible();
  },
};

export const Security: Story = {
  render: ({ children: _children, ...args }) => <RoutedSettings args={args} initialSection="security" />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Laptop")).toBeVisible();
  },
};

export const Users: Story = {
  render: ({ children: _children, ...args }) => <RoutedSettings args={args} initialSection="users" />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("alice", { exact: true })).toBeVisible();
  },
};
