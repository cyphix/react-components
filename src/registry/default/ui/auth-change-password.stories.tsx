import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { AuthClient } from "@/registry/default/lib/auth-client";
import { AuthClientContext } from "@/registry/default/lib/auth-hooks";
import { AuthChangePasswordPage } from "./auth-change-password";

const client = new AuthClient("/storybook/first-login/auth");

const meta = {
  title: "Cyphix/Auth Change Password",
  component: AuthChangePasswordPage,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <AuthClientContext.Provider value={client}><Story /></AuthClientContext.Provider>
    ),
  ],
  beforeEach: () => client.login("first-login", "DemoPassword123!").then(() => undefined),
  args: {
    title: "Change your password",
    description: "Replace your initial password before continuing.",
    onSuccess: fn(),
    onSignedOut: fn(),
  },
  argTypes: {
    title: { control: "text" },
    description: { control: "text" },
    onSuccess: { control: false },
    onSignedOut: { control: false },
  },
} satisfies Meta<typeof AuthChangePasswordPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InitialPasswordChange: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { name: args.title })).toBeVisible();
    const currentPassword = canvas.getByLabelText("Current password");
    const newPassword = "ReplacedPassword456!";
    const confirmation = canvas.getByLabelText("Confirm password");
    const submit = canvas.getByRole("button", { name: "Change password" });
    await userEvent.type(currentPassword, "WrongPassword123!");
    await userEvent.type(canvas.getByLabelText("New password"), newPassword);
    await userEvent.type(confirmation, "mistyped");
    await userEvent.click(submit);
    await expect(await canvas.findByText("Passwords do not match")).toBeVisible();
    await userEvent.clear(confirmation);
    await userEvent.type(confirmation, newPassword);
    await userEvent.click(submit);
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Current password is incorrect");
    await expect(args.onSuccess).not.toHaveBeenCalled();
    await userEvent.clear(currentPassword);
    await userEvent.type(currentPassword, "DemoPassword123!");
    await userEvent.click(submit);
    await waitFor(() => expect(args.onSuccess).toHaveBeenCalledOnce());
    await expect(client.me()).resolves.toMatchObject({ mustChangePassword: false });
  },
};
