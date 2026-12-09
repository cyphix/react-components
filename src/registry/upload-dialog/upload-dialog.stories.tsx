import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { UploadDialog, type UploadDialogFileError, type UploadDialogUpload } from './upload-dialog'

const meta = {
  title: 'Cyphix/Upload Dialog',
  component: UploadDialog,
  tags: ['autodocs'],
  args: {
    open: true,
    accept: 'image/*',
    maxFiles: 2,
    onOpenChange: fn(),
    onUpload: fn<UploadDialogUpload>(async () => {}),
    renderExtraFields: ({ uploading }) => (
      <label className="grid gap-1">
        Tags
        <input className="rounded-md border px-2 py-1" disabled={uploading} />
      </label>
    ),
  },
  argTypes: {
    accept: { control: 'text' },
    multiple: { control: 'boolean' },
    maxFiles: { control: { type: 'number', min: 1 } },
    maxBytes: { control: { type: 'number', min: 1 } },
    initialFiles: { control: false },
    renderExtraFields: { control: false },
    onUpload: { control: false },
    onOpenChange: { control: false },
  },
} satisfies Meta<typeof UploadDialog>

export default meta
type Story = StoryObj<typeof meta>

const photo = new File(['photo'], 'photo.png', { type: 'image/png' })
const icon = new File(['icon'], 'icon.png', { type: 'image/png' })
const extra = new File(['extra'], 'extra.png', { type: 'image/png' })

export const SelectAndUpload: Story = {
  args: { initialFiles: [photo] },
  play: async ({ args }) => {
    const element = await within(document.body).findByRole('dialog', { name: 'Upload files' })
    const dialog = within(element)
    const input = element.querySelector<HTMLInputElement>('input[type=file]')!
    await expect(dialog.getByText('photo.png')).toBeVisible()
    await userEvent.upload(input, [icon, extra])
    await expect(dialog.getByRole('alert')).toHaveTextContent('extra.png: Too many files selected.')
    await userEvent.click(dialog.getByRole('button', { name: 'Remove photo.png' }))
    await userEvent.type(dialog.getByRole('textbox', { name: 'Tags' }), 'concept art')
    await userEvent.click(dialog.getByRole('button', { name: 'Upload' }))
    await expect(args.onUpload).toHaveBeenCalledWith([icon], expect.any(Function))
    await waitFor(() => expect(args.onOpenChange).toHaveBeenCalledWith(false))
  },
}

export const PartialFailure: Story = {
  args: {
    initialFiles: [photo, icon],
    onUpload: fn(),
    onOpenChange: fn(),
  },
  play: async ({ args }) => {
    const dialog = within(await within(document.body).findByRole('dialog'))
    let finishUpload: (errors: readonly UploadDialogFileError[]) => void
    const result = new Promise<readonly UploadDialogFileError[]>((resolve) => { finishUpload = resolve })
    args.onUpload.mockImplementation(async (_files, reportProgress) => {
      reportProgress({ state: 'uploading', uploadPercent: 60 })
      return result
    })
    const upload = dialog.getByRole('button', { name: 'Upload' })
    await userEvent.click(upload)
    await expect(dialog.getByRole('progressbar', { name: 'Upload progress for 2 files' })).toHaveAttribute('aria-valuenow', '60')
    await expect(upload).toBeDisabled()
    await expect(dialog.getByRole('textbox', { name: 'Tags' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await expect(args.onOpenChange).not.toHaveBeenCalled()

    const reportProgress = args.onUpload.mock.calls[0][1]
    reportProgress({ state: 'processing', processingPercent: 25 })
    await waitFor(() => expect(dialog.getByRole('progressbar', { name: 'Server processing progress for 2 files' })).toHaveAttribute('aria-valuenow', '25'))
    finishUpload!([{ file: icon, message: 'Could not read image.' }])
    await expect(await dialog.findByRole('alert')).toHaveTextContent('icon.png: Could not read image.')
    await expect(dialog.queryByText('photo.png')).not.toBeInTheDocument()
    await expect(dialog.getByRole('button', { name: 'Remove icon.png' })).toBeEnabled()
    args.onUpload.mockResolvedValueOnce(undefined)
    await userEvent.click(upload)
    await expect(args.onUpload).toHaveBeenLastCalledWith([icon], expect.any(Function))
    await waitFor(() => expect(args.onOpenChange).toHaveBeenCalledWith(false))
  },
}

export const ValidatesInitialFiles: Story = {
  args: {
    maxFiles: 1,
    maxBytes: photo.size,
    initialFiles: [
      new File(['text'], 'notes.txt', { type: 'text/plain' }),
      new File(['too many bytes'], 'large.png', { type: 'image/png' }),
      photo,
      icon,
    ],
    onUpload: fn<UploadDialogUpload>(async () => {}),
  },
  play: async ({ args }) => {
    const dialog = within(await within(document.body).findByRole('dialog'))
    const errors = dialog.getByRole('alert')
    await expect(errors).toHaveTextContent('notes.txt: Unsupported file type.')
    await expect(errors).toHaveTextContent('large.png: File is too large.')
    await expect(errors).toHaveTextContent('icon.png: Too many files selected.')
    await expect(dialog.getAllByRole('button', { name: /^Remove / })).toHaveLength(1)
    await userEvent.click(dialog.getByRole('button', { name: 'Upload' }))
    await expect(args.onUpload).toHaveBeenCalledWith([photo], expect.any(Function))
  },
}
