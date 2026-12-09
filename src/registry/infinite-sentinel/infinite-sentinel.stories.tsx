import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fn } from "storybook/test";
import { InfiniteSentinel, type InfiniteSentinelProps } from "./infinite-sentinel";

const pageSize = 20;
const pageCount = 3;

function PaginatedResults({ disabled, onVisible, ...args }: InfiniteSentinelProps) {
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const hasNextPage = pages < pageCount;

  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => {
      setPages((count) => count + 1);
      setLoading(false);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [loading]);

  return (
    <>
      <div className="h-48 overflow-auto rounded-md border p-4" role="region" aria-label="Example results" tabIndex={0}>
        <ul className="space-y-3">
          {Array.from({ length: pages * pageSize }, (_, i) => <li key={i}>Result {i + 1}</li>)}
        </ul>
        <InfiniteSentinel
          {...args}
          disabled={disabled || loading || !hasNextPage}
          onVisible={() => {
            onVisible();
            setLoading(true);
          }}
        />
      </div>
      <p role="status" className="mt-2 text-sm text-muted-foreground">
        {loading ? "Loading more results…" : hasNextPage ? "Scroll to load more results." : "End of results."}
      </p>
    </>
  );
}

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
  render: (args) => <PaginatedResults {...args} />,
} satisfies Meta<typeof InfiniteSentinel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ScrollToLoad: Story = {
  play: async ({ args, canvas }) => {
    await expect(args.onVisible).not.toHaveBeenCalled();
    const results = canvas.getByRole("region", { name: "Example results" });
    await expect(canvas.getAllByRole("listitem")).toHaveLength(20);
    results.scrollTop = results.scrollHeight;
    await expect(await canvas.findByText("Loading more results…")).toBeVisible();
    await expect(await canvas.findByText("Result 40")).toBeInTheDocument();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(40);

    results.scrollTop = results.scrollHeight;
    await expect(await canvas.findByText("End of results.")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(60);
    await expect(args.onVisible).toHaveBeenCalledTimes(2);
  },
};
