import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { ThemeProvider, ThemeToggle } from "./theme";

const meta = {
  title: "Cyphix/Theme",
  component: ThemeToggle,
  tags: ["autodocs"],
  parameters: { themeControlsPage: true },
  args: { label: "Theme" },
  argTypes: { label: { control: "text" } },
  decorators: [(Story) => (
    <ThemeProvider defaultTheme="dark" storageKey="storybook-cyphix-theme">
      <div className="flex items-center gap-3 rounded-md bg-card p-4 text-card-foreground">
        <Story />
        <span>Choose light, dark, or your system theme.</span>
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
  },
};
