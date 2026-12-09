import type { Meta, StoryObj } from "@storybook/react-vite";
import { LayoutDashboard, Users } from "lucide-react";
import { expect, fn, waitFor, within } from "storybook/test";
import { AppShell } from "./app-shell";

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
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const sidebar = canvasElement.querySelector('[data-sidebar="sidebar"]')!;
    await expect(sidebar).toBeVisible();
    const toggle = within(canvas.getByRole("banner")).getByRole("button", { name: "Toggle Sidebar" });
    await userEvent.click(toggle);
    await expect(sidebar.closest("[data-state]")).toHaveAttribute("data-state", "collapsed");
    await userEvent.click(toggle);

    await userEvent.click(canvas.getByRole("button", { name: /account menu for alex/i }));
    const page = within(canvasElement.ownerDocument.body);
    await expect(await page.findByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/profile");
    const signOut = page.getByRole("menuitem", { name: "Sign out" });
    await userEvent.click(signOut);
    await expect(args.account?.onSignOut).toHaveBeenCalledOnce();
    await waitFor(() => expect(signOut).not.toBeInTheDocument());
  },
};
