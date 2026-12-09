import { afterEach, describe, expect, it, vi } from "vitest";
import { createBackupImportClient } from "./backup-settings";

class UploadRequest extends EventTarget {
  upload = new EventTarget();
  status = 202;
  response: unknown = { id: "job-1" };
  responseType = "";
  open = vi.fn();
  send = vi.fn<(body: FormData) => void>();
}

function mockUploadRequest() {
  const xhr = new UploadRequest();
  vi.stubGlobal("XMLHttpRequest", class {
    constructor() {
      return xhr;
    }
  });
  return xhr;
}

afterEach(() => vi.unstubAllGlobals());

describe("backup upload transport", () => {
  const file = new File(["archive"], "backup.zip", { type: "application/zip" });
  const client = createBackupImportClient("/custom/import");

  it("uses fetch for multipart uploads by default", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ id: "job-1" }));
    vi.stubGlobal("fetch", fetch);

    await expect(client.stage(file)).resolves.toEqual({ id: "job-1" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/custom/import");
    expect(init?.method).toBe("POST");
    expect((init?.body as FormData | undefined)?.get("file")).toBe(file);
  });

  it("reports computable upload progress and returns the staged job ID", async () => {
    const xhr = mockUploadRequest();
    const report = vi.fn();
    const staged = client.stage(file, report);

    expect(xhr.open).toHaveBeenCalledWith("POST", "/custom/import");
    expect(xhr.responseType).toBe("json");
    expect(xhr.send.mock.calls[0][0].get("file")).toBe(file);
    xhr.upload.dispatchEvent(new ProgressEvent("progress", { loaded: 3 }));
    expect(report).not.toHaveBeenCalled();
    xhr.upload.dispatchEvent(new ProgressEvent("progress", { lengthComputable: true, loaded: 3, total: 8 }));
    expect(report).toHaveBeenCalledWith(37.5);

    xhr.dispatchEvent(new Event("load"));
    await expect(staged).resolves.toEqual({ id: "job-1" });
  });

  it("returns the server error for an unsuccessful tracked upload", async () => {
    const xhr = mockUploadRequest();
    const staged = client.stage(file, vi.fn());
    xhr.status = 413;
    xhr.response = { message: "Backup is too large." };
    xhr.dispatchEvent(new Event("load"));

    await expect(staged).rejects.toThrow("Backup is too large.");
  });
});
