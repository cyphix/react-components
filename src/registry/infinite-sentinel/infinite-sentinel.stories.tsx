import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { InfiniteSentinel } from "./infinite-sentinel";

const meta = {
  title: "Cyphix/Infinite Sentinel",
  component: InfiniteSentinel,
  tags: ["autodocs"],
  args: { disabled: false, onVisible: fn(), rootMargin: "0px" },
  argTypes: {
    disabled: { control: "boolean" },
    rootMargin: { control: "text" },
    root: { control: false },
    onVisible: { control: false },
  },
  decorators: [(Story) => (
    <div className="h-48 overflow-auto rounded-md border p-4" role="region" aria-label="Example results" tabIndex={0}>
      <ul className="space-y-3">
        {Array.from({ length: 20 }, (_, i) => <li key={i}>Result {i + 1}</li>)}
      </ul>
      <Story />
    </div>
  )],
} satisfies Meta<typeof InfiniteSentinel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ScrollToLoad: Story = {
  play: async ({ args, canvas }) => {
    await expect(args.onVisible).not.toHaveBeenCalled();
    const results = canvas.getByRole("region", { name: "Example results" });
    results.scrollTop = results.scrollHeight;
    await waitFor(() => expect(args.onVisible).toHaveBeenCalled());
  },
};
