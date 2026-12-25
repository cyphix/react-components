import type { Meta, StoryObj } from "@storybook/react-vite";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { LayoutDashboard, Settings, Users } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { expect, fn, waitFor, within } from "storybook/test";
import { AppShell, type AppShellProps } from "./app-shell";

const ShellArgsContext = createContext<AppShellProps>({ appName: "Cyphix", children: null });

function ShellOutlet() {
  const args = useContext(ShellArgsContext);
  return <AppShell {...args}><Outlet /></AppShell>;
}

function DashboardPage() {
  return useContext(ShellArgsContext).children;
}

function RoutedShell({ args, initialPath = "/" }: { args: AppShellProps; initialPath?: string }) {
  const [router] = useState(() => {
    const root = createRootRoute({ component: ShellOutlet });
    return createRouter({
      routeTree: root.addChildren([
        createRoute({ getParentRoute: () => root, path: "/", component: DashboardPage }),
        createRoute({ getParentRoute: () => root, path: "/users", component: () => (
          <h1 className="p-6 text-2xl">Users</h1>
        ) }),
        createRoute({ getParentRoute: () => root, path: "/profile", component: () => (
          <h1 className="p-6 text-2xl">Profile settings</h1>
        ) }),
        createRoute({ getParentRoute: () => root, path: "/profile/$section", component: () => (
          <h1 className="p-6 text-2xl">Profile section</h1>
        ) }),
      ]),
      history: createMemoryHistory({ initialEntries: [initialPath] }),
    });
  });
  return <ShellArgsContext.Provider value={args}><RouterProvider router={router} /></ShellArgsContext.Provider>;
}

const meta = {
  title: "Cyphix/App Shell",
  component: AppShell,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    appName: "Cyphix",
    defaultOpen: true,
    groups: [{ label: "Workspace", items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/users", label: "Users", icon: Users },
    ] }],
    account: { username: "Alex", settingsTo: "/profile", onSignOut: fn() },
    children: <h1 className="p-6 text-2xl">Dashboard overview</h1>,
  },
  argTypes: {
    appName: { control: "text" },
    homeTo: { control: "text" },
    defaultOpen: { control: "boolean" },
    logo: { control: false },
    groups: { control: false },
    footerItems: { control: false },
    sidebar: { control: false },
    sidebarFooter: { control: false },
    header: { control: false },
    headerActions: { control: false },
    account: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <RoutedShell args={args} />,
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Dashboard overview" })).toBeVisible();
    const sidebar = canvasElement.querySelector('[data-sidebar="sidebar"]')!;
    await expect(sidebar).toBeVisible();
    const toggle = within(canvas.getByRole("banner")).getByRole("button", { name: "Toggle Sidebar" });
    await userEvent.click(toggle);
    await expect(sidebar.closest("[data-state]")).toHaveAttribute("data-state", "collapsed");
    await userEvent.click(toggle);
    const usersLink = canvas.getByRole("link", { name: "Users" });
    await userEvent.click(usersLink);
    await expect(await canvas.findByRole("heading", { name: "Users" })).toBeVisible();
    await expect(usersLink).toHaveAttribute("aria-current", "page");
    await expect(canvas.queryByRole("heading", { name: "Dashboard overview" })).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: /account menu for alex/i }));
    const page = within(canvasElement.ownerDocument.body);
    await expect(await page.findByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/profile");
    const signOut = page.getByRole("menuitem", { name: "Sign out" });
    await userEvent.click(signOut);
    await expect(args.account?.onSignOut).toHaveBeenCalledOnce();
    await waitFor(() => expect(signOut).not.toBeInTheDocument());
  },
};

export const MobileNavigation: Story = {
  globals: { viewport: { value: "mobile1" } },
  render: (args) => <RoutedShell args={args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Dashboard overview" })).toBeVisible();
    await userEvent.click(within(canvas.getByRole("banner")).getByRole("button", { name: "Toggle Sidebar" }));
    const page = within(canvasElement.ownerDocument.body);
    const sheet = await page.findByRole("dialog", { name: "Sidebar" });
    await userEvent.click(within(sheet).getByRole("link", { name: "Users" }));
    await waitFor(() => expect(sheet).not.toBeInTheDocument());
    await expect(await canvas.findByRole("heading", { name: "Users" })).toBeVisible();
  },
};

export const FooterNavigation: Story = {
  args: {
    defaultOpen: false,
    footerItems: [{ to: "/profile", label: "Settings", icon: Settings }],
    sidebarFooter: <p className="px-2 text-xs text-muted-foreground">v1.2.3</p>,
  },
  render: (args) => <RoutedShell args={args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Dashboard overview" })).toBeVisible();
    const sidebar = canvasElement.querySelector('[data-sidebar="sidebar"]')!;
    await expect(sidebar.closest("[data-state]")).toHaveAttribute("data-state", "collapsed");
    for (const label of canvasElement.querySelectorAll('[data-slot="sidebar-group-label"]')) {
      await expect(getComputedStyle(label).pointerEvents).toBe("none");
    }
    await expect(canvas.getByText("v1.2.3")).not.toBeVisible();
    const settings = canvas.getByRole("link", { name: "Settings" });
    await expect(settings.closest('[data-slot="sidebar-footer"]')).not.toBeNull();
    await userEvent.click(settings);
    await expect(await canvas.findByRole("heading", { name: "Profile settings" })).toBeVisible();
    await expect(settings).toHaveAttribute("aria-current", "page");
  },
};

const nestedArgs = {
  groups: [{ label: "Administration", items: [{ to: "/profile/security", label: "Security", icon: Users }] }],
  footerItems: [{ to: "/profile", label: "Settings", icon: Settings }],
};

export const NestedNavigation: Story = {
  args: nestedArgs,
  render: (args) => <RoutedShell args={args} initialPath="/profile/security" />,
  play: async ({ canvas, userEvent }) => {
    const security = await canvas.findByRole("link", { name: "Security" });
    const settings = canvas.getByRole("link", { name: "Settings" });
    await expect(security).toHaveAttribute("data-status", "active");
    await expect(settings).not.toHaveAttribute("data-status");
    await expect(settings).not.toHaveAttribute("aria-current");
    await userEvent.click(settings);
    await waitFor(() => expect(settings).toHaveAttribute("data-status", "active"));
    await expect(security).not.toHaveAttribute("data-status");
  },
};

export const ParentNavigation: Story = {
  args: nestedArgs,
  render: (args) => <RoutedShell args={args} initialPath="/profile/other" />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Settings" })).toHaveAttribute("data-status", "active");
    await expect(canvas.getByRole("link", { name: "Security" })).not.toHaveAttribute("data-status");
  },
};
