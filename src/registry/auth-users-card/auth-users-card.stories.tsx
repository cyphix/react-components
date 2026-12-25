import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { UsersCard } from '@/registry/default/ui/auth-users-card'

const meta = {
  title: 'Cyphix/Auth Users Card',
  component: UsersCard,
  tags: ['autodocs'],
  args: {},
  argTypes: {
    adminAvatarPath: { control: false },
    avatarBaseUrl: { control: 'text' },
  },
} satisfies Meta<typeof UsersCard>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('admin')).toBeInTheDocument()
    await expect(canvas.getByText('alice')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for alice' }))
    await expect(await within(document.body).findByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    await expect(within(document.body).getByRole('menuitem', { name: 'Reset password' })).toBeInTheDocument()
    await expect(within(document.body).getByRole('menuitem', { name: 'Disable' })).toBeInTheDocument()
    await expect(within(document.body).getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
  },
}

export const ChangeRole: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = await canvas.findByRole('combobox', { name: 'Role for alice' })
    await userEvent.click(trigger)
    await userEvent.click(await within(document.body).findByRole('option', { name: 'Admin' }))
    await waitFor(() => expect(trigger).toHaveTextContent('Admin'))
    await userEvent.click(trigger)
    await userEvent.click(await within(document.body).findByRole('option', { name: 'User' }))
    await waitFor(() => expect(trigger).toHaveTextContent('User'))
  },
}

export const DeleteFlow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: 'Actions for alice' }))
    await userEvent.click(await within(document.body).findByRole('menuitem', { name: 'Delete' }))
    const dialog = await within(document.body).findByRole('dialog')
    await expect(within(dialog).getByText('Delete alice?')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await expect(await canvas.findByText('alice')).toBeInTheDocument()
  },
}

export const Paging: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const ids: number[] = []
    const total = async () => (await (await fetch('/auth/admin/users')).json() as { total: number }).total
    const rows = () => canvasElement.querySelectorAll('tbody tr')
    try {
      await canvas.findByText('alice')
      while (await total() < 11) {
        const response = await fetch('/auth/admin/users', {
          method: 'POST',
          body: JSON.stringify({ username: `zz-${String(ids.length).padStart(2, '0')}` }),
        })
        ids.push((await response.json() as { id: number }).id)
      }
      const last = `zz-${String(ids.length - 1).padStart(2, '0')}`
      await userEvent.click(canvas.getByRole('combobox', { name: 'Rows per page' }))
      await userEvent.click(await body.findByRole('option', { name: '10' }))
      await expect(await canvas.findByText('Page 1 of 2')).toBeInTheDocument()
      await waitFor(() => expect(rows()).toHaveLength(10))
      await expect(canvas.getByRole('button', { name: 'Previous' })).toBeDisabled()

      await userEvent.click(canvas.getByRole('button', { name: 'Next' }))
      await expect(await canvas.findByText(last)).toBeInTheDocument()
      await expect(rows()).toHaveLength(1)
      await expect(canvas.getByRole('button', { name: 'Next' })).toBeDisabled()

      await userEvent.click(canvas.getByRole('button', { name: `Actions for ${last}` }))
      await userEvent.click(await body.findByRole('menuitem', { name: 'Delete' }))
      await userEvent.click(within(await body.findByRole('dialog')).getByRole('button', { name: 'Delete' }))
      // Mirage delays each response, and this waits for the delete and the refetch.
      await expect(await canvas.findByText('Page 1 of 1', {}, { timeout: 5000 })).toBeInTheDocument()
      await waitFor(() => expect(rows()).toHaveLength(10))
      await waitFor(() => expect(body.queryByRole('dialog')).not.toBeInTheDocument())
    } finally {
      await Promise.all(ids.map((id) => fetch(`/auth/admin/users/${id}`, { method: 'DELETE' })))
    }
  },
}
