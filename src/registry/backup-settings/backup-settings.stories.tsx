import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, spyOn, waitFor, within } from "storybook/test";
import { Button } from "@/components/ui/button";
import {
  BackupSettings,
  type BackupImportClient,
  type BackupSettingsProps,
  createBackupImportClient,
} from "./backup-settings";

const nativeBackupUrl = "data:application/zip;base64,UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==";

function BackupSettingsWithStoryExport(args: BackupSettingsProps) {
  return <BackupSettings {...args} exportUrl={args.exportUrl ?? (args.streamExport ? nativeBackupUrl : undefined)} />;
}

const meta = {
  title: "Cyphix/Backup Settings",
  component: BackupSettings,
  render: (args) => <BackupSettingsWithStoryExport {...args} />,
  tags: ["autodocs"],
  args: { pollInterval: 100, onRestored: fn() },
  argTypes: {
    exportUrl: { control: "text" },
    streamExport: { control: "boolean" },
    showUploadProgress: { control: "boolean" },
    exportDescription: { control: "text" },
    importDescription: { control: "text" },
    restoreDescription: { control: "text" },
    pollInterval: { control: "number" },
    client: { control: false },
    jobId: { control: false },
    jobFilename: { control: "text" },
    onJobChange: { control: false },
    onJobStaged: { control: false },
    onJobDiscarded: { control: false },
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

export const StreamedExport: Story = {
  args: {
    streamExport: true,
    client: { ...createBackupImportClient(), exportBackup: fn() },
  },
  play: async ({ args, canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "Export backup" });
    await expect(link).toHaveAttribute("href", nativeBackupUrl);
    await expect(link).toHaveAttribute("download", "");
    const createUrl = spyOn(URL, "createObjectURL");
    try {
      await userEvent.click(link);
      await expect(args.client?.exportBackup).not.toHaveBeenCalled();
      await expect(createUrl).not.toHaveBeenCalled();
    } finally {
      createUrl.mockRestore();
    }
  },
};

export const Restore: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.upload(canvas.getByLabelText("Backup ZIP"), new File(["zip fixture"], "backup.zip", { type: "application/zip" }));
    await userEvent.click(canvas.getByRole("button", { name: "Upload and validate" }));
    await expect(await canvas.findByRole("region", { name: "Backup preview" }, { timeout: 5000 })).toHaveTextContent("ZIP: backup.zip");
    await expect(canvas.getByText(/Validated backup created .*format version 2/)).toBeVisible();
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

export const VersionOnePreview: Story = {
  args: {
    client: {
      ...createBackupImportClient(),
      stage: createBackupImportClient("/api/backup/import?version=1").stage,
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.upload(canvas.getByLabelText("Backup ZIP"), new File(["zip fixture"], "v1-backup.zip", { type: "application/zip" }));
    await userEvent.click(canvas.getByRole("button", { name: "Upload and validate" }));
    const preview = within(await canvas.findByRole("region", { name: "Backup preview" }, { timeout: 5000 }));
    await expect(preview.getByText("Validated backup (format version 1).")).toBeVisible();
    await expect(preview.getByText("records")).toBeVisible();
    await expect(preview.queryByText(/Invalid Date|backup created/)).not.toBeInTheDocument();
  },
};

const jobStorageKey = "storybook.backup-settings.staged-job";

function SavedBackupSettings({ args }: { args: BackupSettingsProps }) {
  const [stagedJob, setStagedJob] = useState<{ id: string; fileName: string } | null>(() => {
    const saved = sessionStorage.getItem(jobStorageKey);
    return saved ? JSON.parse(saved) : null;
  });
  const finishUpload = useRef<() => void>(undefined);
  const [client] = useState<BackupImportClient>(() => {
    const rest = createBackupImportClient();
    return {
      ...rest,
      stage: async (file, onProgress) => {
        if (onProgress) {
          await new Promise<void>((resolve) => {
            finishUpload.current = resolve;
            onProgress(42);
          });
          onProgress(100);
        }
        return rest.stage(file);
      },
    };
  });

  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" onClick={() => finishUpload.current?.()}>
        Finish simulated upload
      </Button>
      <BackupSettingsWithStoryExport
        {...args}
        client={client}
        jobId={stagedJob?.id ?? null}
        jobFilename={stagedJob?.fileName}
        onJobDiscarded={(id) => {
          sessionStorage.removeItem(jobStorageKey);
          setStagedJob(null);
          args.onJobDiscarded?.(id);
        }}
        onJobStaged={(job) => {
          sessionStorage.setItem(jobStorageKey, JSON.stringify(job));
          setStagedJob(job);
          args.onJobStaged?.(job);
        }}
      />
    </div>
  );
}

function UploadAndResumeDemo({ args }: { args: BackupSettingsProps }) {
  const [mount, setMount] = useState(0);
  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" onClick={() => setMount((value) => value + 1)}>
        Remount backup settings
      </Button>
      <SavedBackupSettings key={mount} args={args} />
    </div>
  );
}

export const UploadAndResume: Story = {
  args: { showUploadProgress: true, onJobStaged: fn() },
  render: (args) => <UploadAndResumeDemo args={args} />,
  play: async ({ args, canvas, userEvent }) => {
    try {
      await userEvent.upload(canvas.getByLabelText("Backup ZIP"), new File(["zip fixture"], "original.zip", { type: "application/zip" }));
      await userEvent.click(canvas.getByRole("button", { name: "Upload and validate" }));
      await expect(await canvas.findByText("Uploading backup (42%)…")).toBeVisible();
      await userEvent.click(canvas.getByRole("button", { name: "Finish simulated upload" }));
      const region = { name: "Backup preview" };
      const timeout = { timeout: 5000 };
      await expect(await canvas.findByRole("region", region, timeout)).toHaveTextContent("ZIP: original.zip");
      await expect(args.onJobStaged).toHaveBeenCalledWith({ id: expect.any(String), fileName: "original.zip" });

      const originalInput = canvas.getByLabelText("Backup ZIP");
      await userEvent.click(canvas.getByRole("button", { name: "Remount backup settings" }));
      await expect(originalInput).not.toBeInTheDocument();
      await expect(await canvas.findByRole("region", region, timeout)).toHaveTextContent("ZIP: original.zip");
    } finally {
      sessionStorage.removeItem(jobStorageKey);
    }
  },
};

export const ReplaceExpiredBackup: Story = {
  args: { showUploadProgress: true, onJobDiscarded: fn() },
  beforeEach: () => {
    sessionStorage.setItem(jobStorageKey, JSON.stringify({ id: "expired", fileName: "expired.zip" }));
    return () => sessionStorage.removeItem(jobStorageKey);
  },
  render: (args) => <UploadAndResumeDemo args={args} />,
  play: async ({ args, canvas, userEvent }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Backup not found");
    await userEvent.upload(canvas.getByLabelText("Backup ZIP"), new File(["zip fixture"], "replacement.zip", { type: "application/zip" }));
    await userEvent.click(canvas.getByRole("button", { name: "Upload and validate" }));
    await expect(await canvas.findByText("Uploading backup (42%)…")).toBeVisible();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await expect(args.onJobDiscarded).toHaveBeenCalledWith("expired");
    await expect(sessionStorage.getItem(jobStorageKey)).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Finish simulated upload" }));
    await expect(await canvas.findByRole("region", { name: "Backup preview" }, { timeout: 5000 }))
      .toHaveTextContent("ZIP: replacement.zip");
  },
};
