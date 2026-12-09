import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { AuthLoginPage } from "./auth-routes";

const meta = {
  title: "Cyphix/Auth Routes",
  component: AuthLoginPage,
  tags: ["autodocs"],
  args: {
    appName: "Cyphix",
    fallbackPath: "/profile",
    redirectTo: "/users",
    onSignedIn: fn(),
  },
  argTypes: {
    appName: { control: "text" },
    title: { control: "text" },
    description: { control: "text" },
    fallbackPath: { control: "text" },
    redirectTo: { control: "text" },
    loginPath: { control: "text" },
    banner: { control: false },
    logo: { control: false },
    onSignedIn: { control: false },
  },
} satisfies Meta<typeof AuthLoginPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignIn: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("Username or email"), "admin");
    await userEvent.type(canvas.getByLabelText("Password"), "DemoPassword123!");
    await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(args.onSignedIn).toHaveBeenCalledWith(expect.objectContaining({ username: "admin" })));
  },
};
