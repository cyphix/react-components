import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

import { ImageCropDialog } from './image-crop-dialog'

const illustration = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#134e4a"/><path d="M0 420 180 120 340 370 460 210 640 465V480H0Z" fill="#0f766e"/><circle cx="430" cy="100" r="54" fill="#fde68a"/></svg>'
const source = `data:image/svg+xml,${encodeURIComponent(illustration)}`

const meta = {
  title: 'Cyphix/Image Crop Dialog',
  component: ImageCropDialog,
  tags: ['autodocs'],
  args: {
    open: true,
    source,
    aspect: 5 / 7,
    cropShape: 'rect',
    onSave: fn(),
    onOpenChange: fn(),
  },
  argTypes: {
    source: { control: 'text' },
    aspect: { control: { type: 'number', min: 0.1, step: 0.1 } },
    cropShape: { control: 'select', options: ['rect', 'round'] },
    minZoom: { control: { type: 'number', min: 1 } },
    maxZoom: { control: { type: 'number', min: 1 } },
    showGrid: { control: 'boolean' },
    pending: { control: 'boolean' },
    onSave: { control: false },
    onOpenChange: { control: false },
  },
} satisfies Meta<typeof ImageCropDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Cover: Story = {
  play: async ({ args }) => {
    const dialog = within(await within(document.body).findByRole('dialog', { name: 'Crop image' }))
    const zoom = await dialog.findByRole('slider', { name: 'Zoom' })
    await expect(zoom).toBeEnabled()
    zoom.focus()
    await userEvent.keyboard('{End}')
    await expect(zoom).toHaveValue('4')
    await userEvent.click(dialog.getByRole('button', { name: 'Save crop' }))
    await expect(args.onSave).toHaveBeenCalledWith({
      x: expect.closeTo(0.43),
      y: expect.closeTo(0.375),
      w: expect.closeTo(0.134),
      h: expect.closeTo(0.25),
    })
  },
}

export const RoundFile: Story = {
  args: {
    source: new File([illustration], 'landscape.svg', { type: 'image/svg+xml' }),
    aspect: 1,
    cropShape: 'round',
    saveLabel: 'Add example',
    onSave: fn(),
  },
  play: async ({ args }) => {
    const dialog = within(await within(document.body).findByRole('dialog'))
    await dialog.findByRole('group', { name: 'Image crop area' })
    await userEvent.click(dialog.getByRole('button', { name: 'Add example' }))
    await expect(args.onSave).toHaveBeenCalledWith({ x: expect.closeTo(0.125), y: 0, w: 0.75, h: 1 })
  },
}

export const Fallback: Story = {
  args: {
    source: 'data:image/png,invalid',
    fallbackSrc: source,
    initialCrop: { x: 0.2, y: 0.3, w: 0.2142857143, h: 0.4 },
    onSave: fn(),
  },
  play: async ({ args }) => {
    const dialog = within(await within(document.body).findByRole('dialog'))
    await expect(await dialog.findByRole('group', { name: 'Image crop area' })).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: 'Save crop' }))
    await expect(args.onSave).toHaveBeenCalledWith({
      x: expect.closeTo(0.2),
      y: expect.closeTo(0.3),
      w: expect.closeTo(0.214),
      h: expect.closeTo(0.4),
    })
  },
}

export const InAnotherDialog: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(false)
    return (
      <Dialog open>
        <DialogContent>
          <DialogTitle>Upload image</DialogTitle>
          <DialogDescription>Choose how to prepare your image.</DialogDescription>
          <Button onClick={() => setOpen(true)}>Crop image</Button>
          <ImageCropDialog {...args} open={open} onOpenChange={setOpen} />
        </DialogContent>
      </Dialog>
    )
  },
  play: async () => {
    const body = within(document.body)
    const upload = await body.findByRole('dialog', { name: 'Upload image' })
    const trigger = within(upload).getByRole('button', { name: 'Crop image' })
    const original = upload.setAttribute
    const hiddenWhileFocused: Element[] = []
    upload.setAttribute = function (name, value) {
      const focused = document.activeElement
      if (name === 'aria-hidden' && value === 'true' && focused && upload.contains(focused)) {
        hiddenWhileFocused.push(focused)
      }
      original.call(this, name, value)
    }
    try {
      await userEvent.click(trigger)
      const dialog = await body.findByRole('dialog', { name: 'Crop image' })
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
      await expect(document.activeElement?.closest('[aria-hidden="true"]')).toBeNull()
      await expect(hiddenWhileFocused).toHaveLength(0)
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(trigger).toHaveFocus())
    } finally {
      delete (upload as Partial<HTMLElement>).setAttribute
    }
  },
}
