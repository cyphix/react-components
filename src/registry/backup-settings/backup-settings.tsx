import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

export interface BackupJob {
  id: string;
  status: "validating" | "ready" | "restoring" | "complete" | "failed";
  manifest?: {
    version: number | string;
    created_at: string;
    counts: Record<string, number>;
    missing_media?: string[];
  } | null;
  progress?: number;
  error?: string | null;
}

export interface BackupImportClient {
  exportBackup?: (url: string) => Promise<Response>;
  stage: (file: File) => Promise<{ id: string }>;
  get: (id: string, signal: AbortSignal) => Promise<BackupJob>;
  restore: (id: string) => Promise<unknown>;
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.message === "string" ? body.message : `Backup request failed (${response.status}).`);
  }
  return response;
}

export function createBackupImportClient(importUrl = "/api/backup/import"): BackupImportClient {
  const path = (id: string) => `${importUrl}/${encodeURIComponent(id)}`;
  return {
    exportBackup: request,
    stage: async (file) => {
      const body = new FormData();
      body.set("file", file);
      return (await request(importUrl, { method: "POST", body })).json();
    },
    get: async (id, signal) => (await request(path(id), { signal })).json(),
    restore: (id) => request(`${path(id)}/apply`, { method: "POST" }),
  };
}

const defaultClient = createBackupImportClient();

function exportFilename(disposition: string | null) {
  const extended = disposition?.match(/(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i)?.[1];
  if (extended) {
    try {
      const filename = decodeURIComponent(extended.trim()).trim();
      if (filename) return filename;
    } catch {
      // Fall back to the plain filename parameter.
    }
  }
  const plain = disposition?.match(/(?:^|;)\s*filename\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;]+))/i);
  return (plain?.[1]?.replace(/\\(.)/g, "$1") ?? plain?.[2])?.trim() || "backup.zip";
}

async function downloadBackup(response: Response) {
  if (!response.ok) throw new Error(`Backup request failed (${response.status}).`);

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFilename(response.headers.get("Content-Disposition"));
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export interface BackupSettingsProps {
  client?: BackupImportClient;
  exportUrl?: string;
  exportDescription?: string;
  importDescription?: string;
  restoreDescription?: string;
  jobId?: string | null;
  onJobChange?: (id: string) => void;
  onRestored?: (job: BackupJob) => void;
  pollInterval?: number;
}

export function BackupSettings({
  client = defaultClient,
  exportUrl = "/api/backup/export",
  exportDescription = "Download a ZIP archive of your app data.",
  importDescription = "Upload a backup ZIP to validate it before restoring.",
  restoreDescription = "Restoring this archive changes app data. Review the backup preview before continuing.",
  jobId,
  onJobChange,
  onRestored,
  pollInterval = 1000,
}: BackupSettingsProps) {
  const queryClient = useQueryClient();
  const backupExport = useMutation({
    mutationFn: async () => downloadBackup(await (client.exportBackup ?? request)(exportUrl)),
  });
  const inputId = useId();
  const [localJob, setLocalJob] = useState<{ id: string; fileName: string }>();
  const [confirm, setConfirm] = useState(false);
  const [reported, setReported] = useState<string>();
  const id = jobId === undefined ? localJob?.id : jobId;
  const key = ["backup-settings", inputId, id];
  const job = useQuery({
    queryKey: key,
    enabled: !!id,
    queryFn: ({ signal }) => client.get(id!, signal),
    refetchInterval: ({ state }) =>
      state.data?.status === "validating" || state.data?.status === "restoring" ? pollInterval : false,
  });
  const current = job.data;
  useEffect(() => {
    if (current?.status === "complete" && reported !== current.id) {
      setReported(current.id);
      onRestored?.(current);
    }
  }, [current, reported, onRestored]);

  const restore = useMutation({
    mutationFn: (id: string) => client.restore(id),
    onSuccess: async () => {
      setConfirm(false);
      await queryClient.invalidateQueries({ queryKey: key, exact: true });
    },
  });
  const upload = useMutation({
    mutationFn: (file: File) => client.stage(file),
    onSuccess: ({ id }, file) => {
      setLocalJob({ id, fileName: file.name });
      onJobChange?.(id);
    },
  });
  const busy = upload.isPending || restore.isPending || job.isFetching && !current ||
    current?.status === "validating" || current?.status === "restoring";
  const form = useForm({
    defaultValues: { archive: null as File | null },
    onSubmit: async ({ value }) => {
      if (!value.archive || busy) return;
      restore.reset();
      await upload.mutateAsync(value.archive).catch(() => undefined);
    },
  });
  const error = upload.error?.message ?? job.error?.message ??
    (current?.status === "failed" ? current.error || "The backup could not be restored." : undefined);
  const counts = Object.entries(current?.manifest?.counts ?? {}).filter(([, count]) => count > 0);
  const missingMedia = current?.manifest?.missing_media?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader><CardTitle>Export backup</CardTitle><CardDescription>{exportDescription}</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          <Button disabled={backupExport.isPending} onClick={() => backupExport.mutate()}>
            <Download /> Export backup
          </Button>
          {backupExport.isPending && <p role="status">Preparing backup…</p>}
          {backupExport.error && <p role="alert" className="text-destructive">{backupExport.error.message}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Import backup</CardTitle><CardDescription>{importDescription}</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <form className="space-y-3" onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}>
            <form.Field name="archive">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor={inputId}>Backup ZIP</FieldLabel>
                  <Input id={inputId} type="file" accept=".zip,application/zip" disabled={busy}
                    onChange={(event) => field.handleChange(event.currentTarget.files?.[0] ?? null)} />
                </Field>
              )}
            </form.Field>
            <form.Subscribe selector={(state) => state.values.archive}>
              {(archive) => <Button type="submit" disabled={!archive || busy}><Upload /> Upload and validate</Button>}
            </form.Subscribe>
          </form>

          {upload.isPending && <p role="status">Uploading backup…</p>}
          {!upload.isPending && current?.status === "validating" && <p role="status">Validating backup…</p>}
          {current?.status === "restoring" && <p role="status">Restoring backup…</p>}
          {(current?.status === "validating" || current?.status === "restoring") && current.progress != null &&
            <Progress aria-label="Backup progress" value={current.progress} />}
          {!upload.isPending && current?.status === "complete" && <p role="status">Backup restored.</p>}
          {error && <p role="alert" className="text-destructive">{error}</p>}

          {!upload.isPending && current?.status === "ready" && (
            <section aria-label="Backup preview" className="space-y-3 border-t pt-4">
              {localJob && localJob.id === id && <p>ZIP: {localJob.fileName}</p>}
              {current.manifest && (
                <p>Validated backup created {new Date(current.manifest.created_at).toLocaleString()} (format version {current.manifest.version}).</p>
              )}
              {missingMedia > 0 && <p>Missing original media files: {missingMedia.toLocaleString()}.</p>}
              {counts.length > 0 && (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {counts.map(([name, count]) => (
                    <div key={name} className="flex justify-between gap-2">
                      <dt className="capitalize">{name.replaceAll("_", " ")}</dt><dd>{count.toLocaleString()}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <Dialog open={confirm} onOpenChange={(open) => {
                if (restore.isPending) return;
                if (open) restore.reset();
                setConfirm(open);
              }}>
                <DialogTrigger render={<Button disabled={busy || job.isError} />}>Restore backup</DialogTrigger>
                <DialogContent showCloseButton={!restore.isPending}>
                  <DialogHeader>
                    <DialogTitle>Restore this backup?</DialogTitle>
                    <DialogDescription>{restoreDescription}</DialogDescription>
                  </DialogHeader>
                  {restore.error && <p role="alert" className="text-destructive">{restore.error.message}</p>}
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" disabled={restore.isPending} />}>Cancel</DialogClose>
                    <Button variant="destructive" disabled={restore.isPending} onClick={() => restore.mutate(current.id)}>
                      {restore.isPending ? "Starting restore…" : "Restore backup"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </section>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
