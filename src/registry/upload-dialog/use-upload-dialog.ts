"use client"

import { useEffect, useRef, useState } from "react"

import type { FileDropzoneRejection } from "@/registry/file-dropzone/file-dropzone"

export type UploadDialogProgress = {
  state: "uploading" | "processing"
  uploadPercent?: number
  processingPercent?: number
}

export type UploadDialogFileError = {
  file: File
  message: string
}

/** Resolve on success, return errors for failed files, or throw for a batch failure. */
export type UploadDialogUpload = (
  files: readonly File[],
  reportProgress: (progress: UploadDialogProgress) => void,
) => Promise<void | readonly UploadDialogFileError[]>

type QueuedFile = { id: string; file: File }

const rejectionMessages: Record<FileDropzoneRejection["reason"], string> = {
  "invalid-type": "Unsupported file type.",
  "too-large": "File is too large.",
  "too-many-files": "Too many files selected.",
}

export function useUploadDialog({
  open,
  initialFiles,
  multiple,
  maxFiles,
  onOpenChange,
  onUpload,
}: {
  open: boolean
  initialFiles?: readonly File[] | null
  multiple: boolean
  maxFiles?: number
  onOpenChange: (open: boolean) => void
  onUpload: UploadDialogUpload
}) {
  const limit = Math.min(multiple ? Infinity : 1, maxFiles ?? Infinity)
  const seed = () => (initialFiles ?? []).slice(0, limit).map((file, i) => ({ id: `initial-${i}`, file }))
  const [wasOpen, setWasOpen] = useState(open)
  const [queue, setQueue] = useState<QueuedFile[]>(() => open ? seed() : [])
  const [rejections, setRejections] = useState<FileDropzoneRejection[]>([])
  const [fileErrors, setFileErrors] = useState<readonly UploadDialogFileError[]>([])
  const [batchError, setBatchError] = useState<string>()
  const [progress, setProgress] = useState<UploadDialogProgress>()
  const nextId = useRef(0)
  const attempt = useRef<symbol | null>(null)

  if (open !== wasOpen) {
    setWasOpen(open)
    setQueue(open ? seed() : [])
    setRejections([])
    setFileErrors([])
    setBatchError(undefined)
    setProgress(undefined)
  }

  useEffect(() => () => { attempt.current = null }, [open])

  const remainingSlots = multiple ? Math.max(0, limit - queue.length) : limit

  function addFiles(files: File[]) {
    setRejections([])
    const added = files.map((file) => ({ id: String(nextId.current++), file }))
    setQueue((prev) => multiple ? [...prev, ...added].slice(0, limit) : added.slice(0, limit))
    if (!multiple) setFileErrors([])
  }

  function removeFile(id: string) {
    const file = queue.find((item) => item.id === id)?.file
    setQueue((prev) => prev.filter((item) => item.id !== id))
    if (queue.filter((item) => item.file === file).length <= 1) {
      setFileErrors((prev) => prev.filter((error) => error.file !== file))
    }
  }

  function changeOpen(next: boolean) {
    if (!attempt.current) onOpenChange(next)
  }

  const files = queue.map(({ file }) => file)

  async function upload() {
    if (attempt.current || !files.length) return
    const current = Symbol()
    attempt.current = current
    setRejections([])
    setFileErrors([])
    setBatchError(undefined)
    setProgress({ state: "uploading" })

    let succeeded = false
    try {
      const errors = await onUpload(files, (update) => {
        if (attempt.current === current) setProgress(update)
      })
      if (attempt.current !== current) return
      if (errors?.length) {
        setFileErrors(errors)
        const failed = new Set(errors.map(({ file }) => file))
        setQueue((prev) => prev.filter(({ file }) => failed.has(file)))
      } else {
        succeeded = true
      }
    } catch (error) {
      if (attempt.current === current) {
        setBatchError(error instanceof Error && error.message ? error.message : "Upload failed.")
      }
    } finally {
      if (attempt.current === current) {
        attempt.current = null
        setProgress(undefined)
      }
    }
    if (succeeded) onOpenChange(false)
  }

  return {
    attachments: queue.map(({ id, file }) => ({ id, name: file.name })),
    files,
    remainingSlots,
    addFiles,
    removeFile,
    rejectFiles: setRejections,
    changeOpen,
    upload,
    progress,
    progressLabel: files.length === 1 ? files[0].name : `${files.length} files`,
    errors: [
      ...(batchError ? [batchError] : []),
      ...fileErrors.map(({ file, message }) => `${file.name}: ${message}`),
      ...rejections.map(({ file, reason }) => `${file.name}: ${rejectionMessages[reason]}`),
    ],
  }
}
