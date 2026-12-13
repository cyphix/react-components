import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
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
    created_at?: string;
    counts: Record<string, number>;
    missing_media?: string[];
  } | null;
  progress?: number;
  error?: string | null;
}

export interface BackupImportClient {
  exportBackup?: (url: string) => Promise<Response>;
  stage: (file: File, onProgress?: (percentage: number) => void) => Promise<{ id: string }>;
  get: (id: string, signal: AbortSignal) => Promise<BackupJob>;
  restore: (id: string) => Promise<unknown>;
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw backupRequestError(response.status, body);
  }
  return response;
}

function backupRequestError(status: number, body: { message?: unknown } | null) {
  return Object.assign(
    new Error(typeof body?.message === "string" ? body.message : `Backup request failed (${status}).`),
    { status },
  );
}

function stageWithProgress(
  url: string,
  body: FormData,
  onProgress: (percentage: number) => void,
): Promise<{ id: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(100 * event.loaded / event.total);
    });
    xhr.open("POST", url);
    xhr.responseType = "json";
    xhr.addEventListener("load", () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(backupRequestError(xhr.status, xhr.response));
      } else if (typeof xhr.response?.id === "string") {
        resolve({ id: xhr.response.id });
      } else {
        reject(new Error("Backup upload did not return a job ID."));
      }
    });
    xhr.addEventListener("error", () => reject(new Error("Backup upload failed.")));
    xhr.send(body);
  });
}

export function createBackupImportClient(importUrl = "/api/backup/import"): BackupImportClient {
  const path = (id: string) => `${importUrl}/${encodeURIComponent(id)}`;
  return {
    exportBackup: request,
    stage: async (file, onProgress) => {
      const body = new FormData();
      body.set("file", file);
      if (onProgress) return stageWithProgress(importUrl, body, onProgress);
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
  streamExport?: boolean;
  showUploadProgress?: boolean;
  exportDescription?: string;
  importDescription?: string;
  restoreDescription?: string;
  jobId?: string | null;
  jobFilename?: string | null;
  onJobChange?: (id: string) => void;
  onJobStaged?: (job: { id: string; fileName: string }) => void;
  onJobDiscarded?: (id: string) => void;
  onRestored?: (job: BackupJob) => void;
  pollInterval?: number;
}

export function BackupSettings({
  client = defaultClient,
  exportUrl = "/api/backup/export",
  streamExport = false,
  showUploadProgress = false,
  exportDescription = "Download a ZIP archive of your app data.",
  importDescription = "Upload a backup ZIP to validate it before restoring.",
  restoreDescription = "Restoring this archive changes app data. Review the backup preview before continuing.",
  jobId,
  jobFilename,
  onJobChange,
  onJobStaged,
  onJobDiscarded,
  onRestored,
  pollInterval = 1000,
}: BackupSettingsProps) {
  const queryClient = useQueryClient();
  const backupExport = useMutation({
    mutationFn: async () => downloadBackup(await (client.exportBackup ?? request)(exportUrl)),
  });
  const inputId = useId();
  const [localJob, setLocalJob] = useState<{ id: string; fileName: string }>();
  const [discardedId, setDiscardedId] = useState<string>();
  const [uploadProgress, setUploadProgress] = useState<number>();
  const [confirm, setConfirm] = useState(false);
  const [reported, setReported] = useState<string>();
  const selectedId = jobId === undefined ? localJob?.id : jobId;
  const id = selectedId === discardedId ? undefined : selectedId;
  const fileName = localJob && localJob.id === id ? localJob.fileName : jobFilename;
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
    mutationFn: (file: File) => showUploadProgress
      ? client.stage(file, (percentage) => setUploadProgress(Math.round(percentage)))
      : client.stage(file),
    onSuccess: ({ id }, file) => {
      const staged = { id, fileName: file.name };
      setDiscardedId(undefined);
      setLocalJob(staged);
      onJobChange?.(id);
      onJobStaged?.(staged);
    },
  });
  const busy = upload.isPending || restore.isPending || job.isFetching && !current ||
    current?.status === "validating" || current?.status === "restoring";
  const form = useForm({
    defaultValues: { archive: null as File | null },
    onSubmit: async ({ value }) => {
      if (!value.archive || busy) return;
      const lookupError = job.error;
      if (id && lookupError && "status" in lookupError &&
          (lookupError.status === 404 || lookupError.status === 410)) {
        setDiscardedId(id);
        if (localJob?.id === id) setLocalJob(undefined);
        onJobDiscarded?.(id);
      }
      restore.reset();
      setUploadProgress(undefined);
      await upload.mutateAsync(value.archive).catch(() => undefined);
    },
  });
  const error = upload.error?.message ?? (upload.isPending ? undefined :
    job.error?.message ??
    (current?.status === "failed" ? current.error || "The backup could not be restored." : undefined));
  const counts = Object.entries(current?.manifest?.counts ?? {}).filter(([, count]) => count > 0);
  const missingMedia = current?.manifest?.missing_media?.length ?? 0;
  const createdAt = Date.parse(current?.manifest?.created_at ?? "");

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader><CardTitle>Export backup</CardTitle><CardDescription>{exportDescription}</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {streamExport ? (
            <a href={exportUrl} download className={buttonVariants()}>
              <Download /> Export backup
            </a>
          ) : (
            <>
              <Button disabled={backupExport.isPending} onClick={() => backupExport.mutate()}>
                <Download /> Export backup
              </Button>
              {backupExport.isPending && <p role="status">Preparing backup…</p>}
              {backupExport.error && <p role="alert" className="text-destructive">{backupExport.error.message}</p>}
            </>
          )}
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

          {upload.isPending && (
            <p role="status">
              Uploading backup{showUploadProgress && uploadProgress !== undefined ? ` (${uploadProgress}%)` : ""}…
            </p>
          )}
          {!upload.isPending && current?.status === "validating" && <p role="status">Validating backup…</p>}
          {current?.status === "restoring" && <p role="status">Restoring backup…</p>}
          {(current?.status === "validating" || current?.status === "restoring") && current.progress != null &&
            <Progress aria-label="Backup progress" value={current.progress} />}
          {!upload.isPending && current?.status === "complete" && <p role="status">Backup restored.</p>}
          {error && <p role="alert" className="text-destructive">{error}</p>}

          {!upload.isPending && current?.status === "ready" && (
            <section aria-label="Backup preview" className="space-y-3 border-t pt-4">
              {fileName && <p>ZIP: {fileName}</p>}
              {current.manifest && (
                <p>
                  Validated backup
                  {Number.isFinite(createdAt) && ` created ${new Date(createdAt).toLocaleString()}`}
                  {" "}(format version {current.manifest.version}).
                </p>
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
