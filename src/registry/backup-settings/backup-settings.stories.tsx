import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { BackupSettings } from "./backup-settings";

const meta = {
  title: "Cyphix/Backup Settings",
  component: BackupSettings,
  tags: ["autodocs"],
  args: { pollInterval: 100, onRestored: fn() },
  argTypes: {
    exportUrl: { control: "text" },
    exportDescription: { control: "text" },
    importDescription: { control: "text" },
    restoreDescription: { control: "text" },
    pollInterval: { control: "number" },
    client: { control: false },
    jobId: { control: false },
    onJobChange: { control: false },
    onRestored: { control: false },
  },
} satisfies Meta<typeof BackupSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Restore: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(canvas.getByRole("link", { name: "Export backup" })).toHaveAttribute("href", "/api/backup/export");
    await userEvent.upload(canvas.getByLabelText("Backup ZIP"), new File(["zip fixture"], "backup.zip", { type: "application/zip" }));
    await userEvent.click(canvas.getByRole("button", { name: "Upload and validate" }));
    await expect(await canvas.findByRole("region", { name: "Backup preview" }, { timeout: 5000 })).toHaveTextContent("ZIP: backup.zip");
    await userEvent.click(canvas.getByRole("button", { name: "Restore backup" }));

    const page = within(canvasElement.ownerDocument.body);
    let dialog = await page.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("button", { name: "Restore backup" }));
    dialog = await page.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Restore backup" }));
    await expect(await canvas.findByText("Backup restored.", {}, { timeout: 5000 })).toBeVisible();
    await expect(page.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(args.onRestored).toHaveBeenCalledWith(expect.objectContaining({ status: "complete" })));
  },
};
