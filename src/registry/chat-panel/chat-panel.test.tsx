import type { ComponentProps } from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { SidePanelProvider } from "@/registry/default/ui/side-panel"
import { ChatPanel, type ChatPanelMessage } from "./chat-panel"

function panel(props: ComponentProps<typeof ChatPanel>) {
  return (
    <SidePanelProvider defaultOpen>
      <ChatPanel {...props} />
    </SidePanelProvider>
  )
}

const messages: ChatPanelMessage[] = [
  { id: "notice", role: "system", content: "Conversation started" },
  { id: "question", role: "user", content: <strong>Question</strong> },
  { id: "response", role: "assistant", content: "Response" },
]

describe("ChatPanel", () => {
  it("renders messages in a transcript log and aligns each role", () => {
    render(panel({ messages }))

    const transcript = screen.getByRole("region", { name: "Messages" })
    const log = screen.getByRole("log")
    expect(transcript).toContainElement(log)
    for (const message of messages) {
      const item = log.querySelector(`[data-message-id="${message.id}"]`)
      const row = item?.querySelector('[data-slot="message"]')
      expect(row).toHaveAttribute("data-role", message.role)
      expect(row).toHaveAttribute("data-align", message.role === "user" ? "end" : "start")
      expect(row?.querySelector('[data-slot="bubble"]')).toHaveAttribute(
        "data-variant",
        message.role === "user" ? "default" : "muted"
      )
    }
    expect(screen.getByText("Question").tagName).toBe("STRONG")
  })

  it("uses custom empty content, message rendering, and transcript children", () => {
    const renderMessage = vi.fn((message: ChatPanelMessage) => <p>Custom: {message.content}</p>)
    const { rerender } = render(panel({ emptyState: "Start a conversation" }))
    expect(screen.getByRole("log")).toHaveTextContent("Start a conversation")

    rerender(panel({ messages, renderMessage }))
    expect(screen.getByText("Custom: Response")).toBeInTheDocument()
    expect(renderMessage).toHaveBeenCalledWith(messages[2])

    renderMessage.mockClear()
    rerender(panel({ messages, renderMessage, children: <p>Custom transcript</p> }))
    expect(screen.getByRole("log")).toHaveTextContent("Custom transcript")
    expect(screen.queryByText("Custom: Response")).not.toBeInTheDocument()
    expect(renderMessage).not.toHaveBeenCalled()
  })

  it("trims a send, prevents a second send while pending, and clears an uncontrolled draft", async () => {
    let finishSend!: () => void
    const onSend = vi.fn(() => new Promise<void>((resolve) => { finishSend = resolve }))
    const onDraftChange = vi.fn()
    render(panel({ defaultDraft: "  Hello  ", onSend, onDraftChange }))
    const input = screen.getByRole("textbox", { name: "Message" })
    const send = screen.getByRole("button", { name: "Send message" })

    fireEvent.click(send)
    expect(onSend).toHaveBeenCalledWith("Hello")
    expect(input).toBeDisabled()
    expect(send).toBeDisabled()
    fireEvent.submit(send.closest("form")!)
    expect(onSend).toHaveBeenCalledTimes(1)

    await act(async () => finishSend())
    expect(input).toHaveValue("")
    expect(input).toBeEnabled()
    expect(send).toBeDisabled()
    expect(onDraftChange).toHaveBeenLastCalledWith("")
  })

  it("keeps a rejected draft and lets the owner update a controlled draft", async () => {
    const onSend = vi.fn().mockRejectedValueOnce(new Error("Send failed")).mockResolvedValueOnce(undefined)
    const onDraftChange = vi.fn()
    const { rerender } = render(panel({ draft: "Retry me", onSend, onDraftChange }))
    const input = screen.getByRole("textbox", { name: "Message" })
    const send = screen.getByRole("button", { name: "Send message" })

    fireEvent.change(input, { target: { value: "New draft" } })
    expect(onDraftChange).toHaveBeenCalledWith("New draft")
    expect(input).toHaveValue("Retry me")
    onDraftChange.mockClear()

    fireEvent.click(send)
    await waitFor(() => expect(send).toBeEnabled())
    expect(input).toHaveValue("Retry me")
    expect(onDraftChange).not.toHaveBeenCalled()

    fireEvent.click(send)
    await waitFor(() => expect(onDraftChange).toHaveBeenCalledWith(""))
    expect(input).toHaveValue("Retry me")
    rerender(panel({ draft: "", onSend, onDraftChange }))
    expect(input).toHaveValue("")
  })
})
