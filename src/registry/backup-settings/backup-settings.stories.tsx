import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, spyOn, waitFor, within } from "storybook/test";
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

export const Export: Story = {
  play: async ({ canvas, userEvent }) => {
    const createUrl = spyOn(URL, "createObjectURL");
    const downloads: { filename: string; href: string }[] = [];
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof HTMLAnchorElement && event.target.download) {
        downloads.push({ filename: event.target.download, href: event.target.href });
        event.preventDefault();
      }
    };
    document.addEventListener("click", onClick);
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Export backup" }));
      await waitFor(() => expect(downloads).toEqual([
        { filename: "storybook-backup.zip", href: expect.stringMatching(/^blob:/) },
      ]));
      const [archive] = createUrl.mock.lastCall ?? [];
      await expect(archive).toBeInstanceOf(Blob);
      if (!(archive instanceof Blob)) throw new Error("Expected a ZIP blob");
      await expect(archive.type).toBe("application/zip");
      const bytes = new Uint8Array(await archive.arrayBuffer());
      await expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
      await expect(Array.from(bytes.slice(-22, -18))).toEqual([0x50, 0x4b, 0x05, 0x06]);
    } finally {
      document.removeEventListener("click", onClick);
      createUrl.mockRestore();
    }
  },
};

export const Restore: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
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
