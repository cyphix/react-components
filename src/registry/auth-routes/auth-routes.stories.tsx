import type { Meta, StoryObj } from "@storybook/react-vite";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { createContext, useContext, useMemo } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { AuthLoginPage, type AuthLoginPageProps } from "./auth-routes";

const LoginArgsContext = createContext<AuthLoginPageProps>({ appName: "Cyphix" });

function LoginRoute() {
  return <AuthLoginPage {...useContext(LoginArgsContext)} />;
}

function RoutedLogin({ args }: { args: AuthLoginPageProps }) {
  const loginPath = args.loginPath || "/login";
  const router = useMemo(() => {
    const root = createRootRoute({ component: Outlet });
    const destinations = [
      { path: "/", heading: "Dashboard" },
      { path: "/profile", heading: "Profile" },
      { path: "/users", heading: "Users directory" },
    ];
    return createRouter({
      routeTree: root.addChildren([
        createRoute({ getParentRoute: () => root, path: loginPath, component: LoginRoute }),
        ...destinations.filter(({ path }) => path !== loginPath).map(({ path, heading }) =>
          createRoute({ getParentRoute: () => root, path, component: () => <h1>{heading}</h1> }),
        ),
      ]),
      history: createMemoryHistory({ initialEntries: [loginPath] }),
    });
  }, [loginPath]);
  return <LoginArgsContext.Provider value={args}><RouterProvider router={router} /></LoginArgsContext.Provider>;
}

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
  render: (args) => <RoutedLogin args={args} />,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("Username or email"), "admin");
    await userEvent.type(canvas.getByLabelText("Password"), "DemoPassword123!");
    await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(args.onSignedIn).toHaveBeenCalledWith(expect.objectContaining({ username: "admin" })));
    await expect(await canvas.findByRole("heading", { name: "Users directory" })).toBeVisible();
    await expect(canvas.queryByLabelText("Username or email")).not.toBeInTheDocument();
  },
};
