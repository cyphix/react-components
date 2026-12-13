import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { TaskRuns, type TaskRunItem } from "./task-runs";

const queuedAt = "2026-01-02T10:00:00Z";
const startedAt = "2026-01-02T10:00:03Z";
const finishedAt = "2026-01-02T10:00:08Z";

function run(id: number, task: string, status: TaskRunItem["status"], fields?: Partial<TaskRunItem>): TaskRunItem {
  return {
    id, task, status, queuedAt,
    startedAt: null, finishedAt: null,
    progressDone: 0, progressTotal: 0,
    summary: [], error: null, lines: [],
    ...fields,
  };
}

const running = run(201, "Refresh thumbnails", "running", {
  dryRun: true, startedAt, progressDone: 3, progressTotal: 4,
  summary: [{ key: "processed", value: 3 }],
  lines: ["Found 4 assets", "Processed 3 assets"],
});
const queued = run(200, "Reindex search", "queued");
const failed = run(199, "Clean up files", "failed", { startedAt, finishedAt, error: "Storage is not available." });
const stopped = run(198, "Clean up files", "stopped", { startedAt, finishedAt });
const canceled = run(197, "Reindex search", "canceled", { finishedAt });
const succeeded = run(196, "Remove expired items", "succeeded", { startedAt, finishedAt });

const meta = {
  title: "Cyphix/Task Runs",
  component: TaskRuns,
  tags: ["autodocs"],
  args: {
    title: "Task queue",
    onRunAction: fn(),
    onClearFinished: fn(),
  },
  argTypes: {
    title: { control: "text" },
    runs: { control: "object" },
    loading: { control: "boolean" },
    error: { control: "text" },
    children: { control: false },
    onRunAction: { control: false },
    onClearFinished: { control: false },
  },
} satisfies Meta<typeof TaskRuns>;

export default meta;
type Story = StoryObj<typeof meta>;

export const History: Story = {
  args: {
    runs: [running, queued, failed, stopped, canceled, succeeded],
    children: <p>Configure scheduled tasks here.</p>,
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(canvas.getByRole("heading", { name: "Task queue" })).toBeVisible();
    await expect(canvas.getByText("Configure scheduled tasks here.")).toBeVisible();
    for (const status of ["running", "queued", "failed", "stopped", "canceled", "succeeded"]) {
      await expect(canvas.getByText(status, { exact: true })).toBeVisible();
    }
    await expect(canvas.getByText("dry run")).toBeVisible();
    await expect(canvas.getByText("processed: 3")).toBeVisible();
    await expect(canvas.getByText("Storage is not available.")).toBeVisible();
    await expect(canvas.getAllByText(/Duration: 5.0s/)).toHaveLength(3);
    await expect(canvas.getByText("75% (3/4)")).toBeVisible();
    await expect(canvas.getByRole("progressbar", { name: "Task progress" })).toHaveAttribute("aria-valuenow", "75");

    const stop = canvas.getByRole("button", { name: "Stop" });
    await userEvent.tab();
    await userEvent.tab();
    await expect(stop).toHaveFocus();
    await expect(await page.findByText("Stop run #201")).toBeVisible();
    await userEvent.click(stop);
    await expect(args.onRunAction).toHaveBeenLastCalledWith(201, "Stop");
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await expect(args.onRunAction).toHaveBeenLastCalledWith(200, "Cancel");
    for (const [index, button] of canvas.getAllByRole("button", { name: "Remove" }).entries()) {
      await userEvent.click(button);
      await expect(args.onRunAction).toHaveBeenLastCalledWith(199 - index, "Remove");
    }
    await userEvent.click(canvas.getByRole("button", { name: "Clear finished" }));
    await expect(args.onClearFinished).toHaveBeenCalled();

    const output = canvas.getByRole("button", { name: "Output (2)" });
    await expect(output).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(output);
    await expect(output).toHaveAttribute("aria-expanded", "true");
    const log = canvas.getByLabelText("Task output");
    await expect(log).toBeVisible();
    await expect(log.textContent).toBe("Found 4 assets\nProcessed 3 assets");
    await userEvent.click(output);
    await waitFor(() => expect(log).not.toBeVisible());
  },
};

export const RunningWithoutTotal: Story = {
  args: { runs: [run(201, "Refresh thumbnails", "running", { startedAt }), queued] },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Clear finished" })).toBeDisabled();
    await expect(canvas.getByText("Progress unknown")).toBeVisible();
    await expect(canvas.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
    await userEvent.click(canvas.getAllByRole("button", { name: "Output (0)" })[0]);
    await expect(canvas.getByText("(no output)")).toBeVisible();
  },
};

export const Loading: Story = {
  args: { loading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Loading runs…");
    await expect(canvas.queryByText("No runs yet")).not.toBeInTheDocument();
  },
};

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No runs yet")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Clear finished" })).toBeDisabled();
  },
};

export const LoadError: Story = {
  args: { error: "Failed to load task queue." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Failed to load task queue.");
    await expect(canvas.queryByText("No runs yet")).not.toBeInTheDocument();
  },
};

export const ActionError: Story = {
  args: {
    runs: [failed],
    onRunAction: fn(async () => { throw new Error("Network error"); }),
    onClearFinished: fn(async () => { throw new Error("Network error"); }),
  },
  play: async ({ canvas, userEvent }) => {
    const remove = canvas.getByRole("button", { name: "Remove" });
    await userEvent.click(remove);
    await expect(await canvas.findByText("Failed to remove run")).toHaveAttribute("role", "alert");
    await expect(remove).toBeEnabled();
    const clear = canvas.getByRole("button", { name: "Clear finished" });
    await userEvent.click(clear);
    await expect(await canvas.findByText("Failed to clear finished runs")).toHaveAttribute("role", "alert");
    await expect(clear).toBeEnabled();
  },
};
