import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { ThemeProvider, ThemeToggle } from "./theme";
import "./theme.stories.css";

const meta = {
  title: "Cyphix/Theme",
  component: ThemeToggle,
  tags: ["autodocs"],
  parameters: {
    themeControlsPage: true,
    docs: {
      description: {
        component:
          "The toggle controls color mode and optional visual themes. In a Vite app, add " +
          "`themeInitPlugin({ storageKey: 'my-app-color-mode' })` from the installed " +
          "`theme-init` file to your Vite plugins. Use the same color-mode options in " +
          "`ThemeProvider`. Vite injects color-mode initialization before first paint; " +
          "the provider does not render a script.",
      },
    },
  },
  args: { label: "Theme" },
  argTypes: { label: { control: "text" } },
  decorators: [(Story) => (
    <ThemeProvider
      defaultTheme="dark"
      storageKey="storybook-cyphix-theme"
      visualThemes={[
        { value: "cyphix-neutral-theme", label: "Neutral" },
        { value: "storybook-alt-theme", label: "Alt" },
      ]}
    >
      <div className="theme-story flex items-center gap-3 rounded-md bg-card p-4 text-card-foreground">
        <Story />
        <span>Choose a color mode and visual theme.</span>
      </div>
    </ThemeProvider>
  )],
} satisfies Meta<typeof ThemeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Toggle: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument;
    await expect(canvasElement.querySelector("script")).not.toBeInTheDocument();
    const page = within(doc.body);
    const button = canvas.getByRole("button", { name: args.label });
    await userEvent.click(button);
    const light = await page.findByRole("menuitemradio", { name: "Light" });
    await waitFor(() => expect(getComputedStyle(light).pointerEvents).not.toBe("none"));
    await userEvent.click(light);
    await waitFor(() => expect(doc.documentElement).toHaveClass("light"));
    await waitFor(() => expect(light).not.toBeInTheDocument());
    await userEvent.click(button);
    const dark = await page.findByRole("menuitemradio", { name: "Dark" });
    await waitFor(() => expect(getComputedStyle(dark).pointerEvents).not.toBe("none"));
    await userEvent.click(dark);
    await waitFor(() => expect(doc.documentElement).toHaveClass("dark"));
    await waitFor(() => expect(dark).not.toBeInTheDocument());
    await userEvent.click(button);
    const alt = await page.findByRole("menuitemradio", { name: "Alt" });
    await waitFor(() => expect(getComputedStyle(alt).pointerEvents).not.toBe("none"));
    await userEvent.click(alt);
    await waitFor(() => expect(doc.documentElement).toHaveAttribute("data-theme", "storybook-alt-theme"));
    await waitFor(() => expect(alt).not.toBeInTheDocument());
    await userEvent.click(button);
    const neutral = await page.findByRole("menuitemradio", { name: "Neutral" });
    await waitFor(() => expect(getComputedStyle(neutral).pointerEvents).not.toBe("none"));
    await userEvent.click(neutral);
    await waitFor(() => expect(doc.documentElement).toHaveAttribute("data-theme", "cyphix-neutral-theme"));
    await waitFor(() => expect(neutral).not.toBeInTheDocument());
  },
};
