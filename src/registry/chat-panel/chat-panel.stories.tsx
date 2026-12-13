import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { SparklesIcon } from 'lucide-react'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import { chatMessages } from '@/storybook/cyphix-fixtures'
import { ChatPanel, type ChatPanelMessage } from './chat-panel'
import { SidePanelInset, SidePanelProvider, SidePanelTab } from '@/registry/default/ui/side-panel'

const longTranscript: ChatPanelMessage[] = [
  { id: 'welcome', role: 'system', content: 'Conversation started' },
  ...Array.from({ length: 12 }, (_, index): ChatPanelMessage[] => [
    { id: `question-${index}`, role: 'user', content: `Can you summarize section ${index + 1}?` },
    { id: `answer-${index}`, role: 'assistant', content: `Section ${index + 1} is ready to review. I’ve outlined the main points and highlighted what to do next.` },
  ]).flat(),
]

function RenderChatPanel({ messages: initialMessages = [], ...args }: ComponentProps<typeof ChatPanel>) {
  const [messages, setMessages] = useState(initialMessages)
  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-lg border">
      <SidePanelProvider defaultOpen={false} className="relative h-full min-h-full">
        <SidePanelInset>
          <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
            <span className="text-sm font-medium">Workspace</span>
          </header>
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-4 text-sm">Use the AI tab to open chat.</div>
        </SidePanelInset>
        <SidePanelTab aria-label="Toggle AI chat" className="absolute">
          <SparklesIcon />
        </SidePanelTab>
        <ChatPanel
          {...args}
          className="absolute h-full"
          messages={messages}
          headerActions={
            <button type="button" className="text-sm" onClick={() => setMessages(initialMessages)}>Reset</button>
          }
          onSend={(value) => {
            setMessages((current) => [
              ...current,
              { id: crypto.randomUUID(), role: 'user', content: value },
              { id: crypto.randomUUID(), role: 'assistant', content: `Echo: ${value}` },
            ])
          }}
        />
      </SidePanelProvider>
    </div>
  )
}

const meta = {
  title: 'Cyphix/Chat Panel',
  component: ChatPanel,
  tags: ['autodocs'],
  args: { loading: false, disabled: false, title: 'Assistant', placeholder: 'Type a message…', messages: chatMessages },
  argTypes: {
    title: { control: 'text' },
    placeholder: { control: 'text' },
    loading: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  render: RenderChatPanel,
} satisfies Meta<typeof ChatPanel>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle AI chat' }))
    await userEvent.type(canvas.getByLabelText('Message'), 'Hello')
    await userEvent.click(canvas.getByRole('button', { name: 'Send message' }))
    await expect(canvas.getByText('Echo: Hello')).toBeInTheDocument()
  },
}

export const Loading: Story = {
  args: { loading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle AI chat' }))
    await expect(canvas.getByLabelText('Message')).toBeDisabled()
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle AI chat' }))
    await expect(canvas.getByLabelText('Message')).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Send message' })).toBeDisabled()
  },
}

export const Empty: Story = {
  args: { messages: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle AI chat' }))
    await expect(canvas.getByRole('log')).toHaveTextContent('No messages yet.')
  },
}

export const LongTranscript: Story = {
  args: { messages: longTranscript },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle AI chat' }))
    const viewport = canvas.getByRole('region', { name: 'Messages' })
    const composer = canvas.getByLabelText('Message')
    const send = canvas.getByRole('button', { name: 'Send message' })
    const distanceFromEnd = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop

    await waitFor(() => expect(distanceFromEnd()).toBeLessThanOrEqual(1))
    await userEvent.type(composer, 'Thanks')
    await userEvent.click(send)
    await expect(canvas.getByText('Echo: Thanks')).toBeInTheDocument()
    await waitFor(() => expect(distanceFromEnd()).toBeLessThanOrEqual(1))

    viewport.focus()
    await userEvent.keyboard('{Control>}{Home}{/Control}')
    viewport.scrollTo({ top: 0, behavior: 'instant' })
    const jump = canvas.getByRole('button', { name: 'Jump to latest message' })
    await waitFor(() => expect(jump).toHaveAttribute('data-active', 'true'))
    await userEvent.type(composer, 'One more question')
    await userEvent.click(send)
    await expect(canvas.getByText('Echo: One more question')).toBeInTheDocument()
    await expect(jump).toHaveAttribute('data-active', 'true')

    await userEvent.click(jump)
    await waitFor(() => expect(distanceFromEnd()).toBeLessThanOrEqual(1))

    await fireEvent.wheel(viewport, { deltaY: 120 })
    await userEvent.type(composer, 'After wheeling down')
    await userEvent.click(send)
    await expect(canvas.getByText('Echo: After wheeling down')).toBeInTheDocument()
    await waitFor(() => expect(distanceFromEnd()).toBeLessThanOrEqual(1))

    viewport.focus()
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.type(composer, 'After pressing down')
    await userEvent.click(send)
    await expect(canvas.getByText('Echo: After pressing down')).toBeInTheDocument()
    await waitFor(() => expect(distanceFromEnd()).toBeLessThanOrEqual(1))
  },
}
