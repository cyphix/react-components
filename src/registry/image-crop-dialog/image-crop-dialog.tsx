"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import Cropper, { type Area, type Point } from "react-easy-crop"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Slider } from "@/components/ui/slider"

/** A crop expressed as fractions of the uncropped image. */
export type ImageCrop = { x: number; y: number; w: number; h: number }

export type ImageCropDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  source?: string | File | null
  fallbackSrc?: string
  sourceError?: boolean
  initialCrop?: ImageCrop | null
  aspect?: number
  cropShape?: "rect" | "round"
  minZoom?: number
  maxZoom?: number
  showGrid?: boolean
  pending?: boolean
  title?: string
  description?: string
  saveLabel?: string
  pendingLabel?: string
  onSave: (crop: ImageCrop) => void
}

export function ImageCropDialog({
  open,
  onOpenChange,
  source,
  fallbackSrc,
  sourceError,
  initialCrop,
  aspect = 1,
  cropShape = "rect",
  minZoom = 1,
  maxZoom = 4,
  showGrid = true,
  pending = false,
  title = "Crop image",
  description = "Drag the image or use the arrow keys to position it, then adjust the zoom.",
  saveLabel = "Save crop",
  pendingLabel = "Saving…",
  onSave,
}: ImageCropDialogProps) {
  const file = typeof source === "string" ? null : source
  const [preview, setPreview] = useState<{ file: File; url: string }>()
  const parentFocus = useRef<HTMLElement | null>(null)
  const releaseParentFocus = useCallback((popup: HTMLDivElement | null) => {
    if (!popup) return
    const active = popup.ownerDocument.activeElement
    parentFocus.current = null
    if (
      popup.hasAttribute("data-nested") &&
      active instanceof HTMLElement &&
      active.closest('[role="dialog"]') &&
      !popup.contains(active)
    ) {
      parentFocus.current = active
      active.blur()
    }
  }, [])

  useEffect(() => {
    if (!open || !file) return
    const url = URL.createObjectURL(file)
    setPreview({ file, url })
    return () => {
      URL.revokeObjectURL(url)
      setPreview(undefined)
    }
  }, [file, open])

  const src = typeof source === "string" ? source : preview && preview.file === file ? preview.url : undefined
  const close = () => onOpenChange(false)

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next) }}>
      <DialogContent
        ref={releaseParentFocus}
        finalFocus={() => parentFocus.current?.isConnected ? parentFocus.current : true}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl data-open:animate-none data-closed:animate-none"
        showCloseButton={!pending}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {open && (src ? (
          <CropEditor
            key={JSON.stringify([src, fallbackSrc, aspect, initialCrop, minZoom, maxZoom])}
            src={src}
            fallbackSrc={fallbackSrc}
            initialCrop={initialCrop}
            aspect={aspect}
            cropShape={cropShape}
            minZoom={minZoom}
            maxZoom={maxZoom}
            showGrid={showGrid}
            pending={pending}
            saveLabel={pending ? pendingLabel : saveLabel}
            onCancel={close}
            onSave={onSave}
          />
        ) : (
          <>
            {sourceError
              ? <p role="alert" className="text-destructive">Could not load the image.</p>
              : <p role="status" className="text-muted-foreground">Loading image…</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button>
            </DialogFooter>
          </>
        ))}
      </DialogContent>
    </Dialog>
  )
}

function CropEditor({
  src,
  fallbackSrc,
  initialCrop,
  aspect,
  cropShape,
  minZoom,
  maxZoom,
  showGrid,
  pending,
  saveLabel,
  onCancel,
  onSave,
}: Pick<ImageCropDialogProps, "fallbackSrc" | "initialCrop" | "onSave"> &
  Required<Pick<ImageCropDialogProps, "aspect" | "cropShape" | "minZoom" | "maxZoom" | "showGrid" | "pending" | "saveLabel">> & {
    src: string
    onCancel: () => void
  }) {
  const zoomId = useId()
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(minZoom)
  const [area, setArea] = useState<ImageCrop>()
  const [usingFallback, setUsingFallback] = useState(false)
  const [failed, setFailed] = useState(false)
  const initialArea = initialCrop && {
    x: initialCrop.x * 100,
    y: initialCrop.y * 100,
    width: initialCrop.w * 100,
    height: initialCrop.h * 100,
  }

  function handleImageError() {
    setArea(undefined)
    if (!usingFallback && fallbackSrc && fallbackSrc !== src) {
      setCrop({ x: 0, y: 0 })
      setZoom(minZoom)
      setUsingFallback(true)
    } else {
      setFailed(true)
    }
  }

  return (
    <>
      <div className="relative h-[min(50dvh,24rem)] w-full overflow-hidden rounded-md bg-muted">
        {failed ? <p role="alert" className="p-4 text-destructive">Could not load the image.</p> : (
          <Cropper
            key={usingFallback ? fallbackSrc : src}
            image={usingFallback ? fallbackSrc : src}
            aspect={aspect}
            cropShape={cropShape}
            crop={crop}
            zoom={zoom}
            minZoom={minZoom}
            maxZoom={maxZoom}
            showGrid={showGrid}
            initialCroppedAreaPercentages={initialArea ?? undefined}
            cropperProps={{ role: "group", "aria-label": "Image crop area", tabIndex: pending ? -1 : 0 }}
            mediaProps={{ alt: "", onError: handleImageError }}
            onCropChange={(next) => { if (!pending) setCrop(next) }}
            onZoomChange={(next) => { if (!pending) setZoom(next) }}
            onCropAreaChange={(next) => setArea(normalizeCrop(next))}
            onTouchRequest={() => !pending}
            onWheelRequest={() => !pending}
          />
        )}
      </div>
      <div className="flex items-center gap-3">
        <span id={zoomId} className="text-xs text-muted-foreground">Zoom</span>
        <Slider
          aria-labelledby={zoomId}
          className="min-w-0 flex-1 [&_[data-slot=slider-range]]:h-full [&_[data-slot=slider-track]]:h-1"
          disabled={pending || !area}
          min={minZoom}
          max={maxZoom}
          step={0.01}
          value={[zoom]}
          onValueChange={(value) => setZoom(typeof value === "number" ? value : value[0])}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="button" disabled={pending || !area} onClick={() => { if (area) onSave(area) }}>{saveLabel}</Button>
      </DialogFooter>
    </>
  )
}

function normalizeCrop(area: Area): ImageCrop {
  const unit = (value: number) => Math.max(0, Math.min(1, value / 100))
  const w = unit(area.width)
  const h = unit(area.height)
  return { x: Math.min(unit(area.x), 1 - w), y: Math.min(unit(area.y), 1 - h), w, h }
}
