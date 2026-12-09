"use client"

import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AttachmentList } from "@/registry/attachment-list/attachment-list"
import { FileDropzone, type FileDropzoneProps } from "@/registry/file-dropzone/file-dropzone"
import { UploadProgress } from "@/registry/upload-progress/upload-progress"

import { useUploadDialog, type UploadDialogUpload } from "./use-upload-dialog"

export type { UploadDialogFileError, UploadDialogProgress, UploadDialogUpload } from "./use-upload-dialog"

export type UploadDialogProps = Pick<FileDropzoneProps, "accept" | "multiple" | "maxFiles" | "maxBytes" | "browseLabel"> & {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpload: UploadDialogUpload
  initialFiles?: readonly File[] | null
  renderExtraFields?: (state: { files: readonly File[]; uploading: boolean }) => ReactNode
  title?: string
  description?: string
  uploadLabel?: string
}

export function UploadDialog({
  open,
  onOpenChange,
  onUpload,
  initialFiles,
  renderExtraFields,
  title = "Upload files",
  description = "Choose the files you want to upload.",
  uploadLabel = "Upload",
  multiple = true,
  maxFiles,
  ...dropzoneProps
}: UploadDialogProps) {
  const dialog = useUploadDialog({
    open,
    initialFiles,
    accept: dropzoneProps.accept,
    multiple,
    maxFiles,
    maxBytes: dropzoneProps.maxBytes,
    onOpenChange,
    onUpload,
  })
  const uploading = dialog.progress !== undefined

  return (
    <Dialog open={open} onOpenChange={dialog.changeOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg" showCloseButton={!uploading}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <FileDropzone
          {...dropzoneProps}
          multiple={multiple}
          maxFiles={dialog.remainingSlots}
          disabled={uploading}
          onFilesSelected={dialog.addFiles}
          onFilesRejected={dialog.rejectFiles}
        />
        <AttachmentList
          attachments={dialog.attachments}
          emptyMessage="No files selected."
          onRemove={uploading ? undefined : ({ id }) => dialog.removeFile(id)}
        />
        {renderExtraFields?.({ files: dialog.files, uploading })}
        {dialog.progress && <UploadProgress fileName={dialog.progressLabel} {...dialog.progress} />}
        {dialog.errors.length > 0 && (
          <div role="alert" className="text-sm text-destructive">
            <ul role="list" className="list-disc space-y-1 pl-5">
              {dialog.errors.map((error, index) => <li key={index}>{error}</li>)}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={uploading} onClick={() => dialog.changeOpen(false)}>Cancel</Button>
          <Button type="button" disabled={uploading || !dialog.files.length} onClick={dialog.upload}>{uploadLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
