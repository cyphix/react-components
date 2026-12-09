import type { Meta, StoryObj } from "@storybook/react-vite";
import { Archive } from "lucide-react";
import { expect } from "storybook/test";
import { AuthSettings, AuthSettingsProfile, AuthSettingsSecurity, AuthSettingsUsers } from "./auth-settings";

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
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("link", { name: "Backup" })).toHaveAttribute("href", "/settings/backup");
    const username = await canvas.findByLabelText("Username");
    await userEvent.clear(username);
    await userEvent.type(username, "demo-admin");
    await expect(username).toHaveValue("demo-admin");
  },
};

export const Security: Story = {
  args: { children: <AuthSettingsSecurity /> },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Laptop")).toBeVisible();
  },
};

export const Users: Story = {
  args: { children: <AuthSettingsUsers /> },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("alice", { exact: true })).toBeVisible();
  },
};
