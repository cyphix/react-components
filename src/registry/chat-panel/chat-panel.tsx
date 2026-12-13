"use client"

import * as React from "react"
import { SendIcon } from "lucide-react"

import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Message, MessageContent } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/components/ui/message-scroller"
import {
  SidePanel,
  SidePanelContent,
  SidePanelFooter,
  SidePanelHeader,
} from "@/registry/default/ui/side-panel"

type ChatPanelMessage = {
  id: string
  role: "user" | "assistant" | "system"
  content: React.ReactNode
}

function ChatTranscriptViewport({ children }: { children: React.ReactNode }) {
  const { scrollToEnd } = useMessageScroller()

  function keepFollowingAtEnd(viewport: HTMLDivElement) {
    if (viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 1) {
      scrollToEnd()
    }
  }

  return (
    <MessageScrollerViewport
      onWheel={(event) => {
        if (event.deltaY > 0 && !event.ctrlKey && !event.shiftKey) {
          keepFollowingAtEnd(event.currentTarget)
        }
      }}
      onKeyDown={(event) => {
        if (
          event.key === "ArrowDown" ||
          event.key === "PageDown" ||
          event.key === "End" ||
          (event.key === " " && !event.shiftKey)
        ) {
          keepFollowingAtEnd(event.currentTarget)
        }
      }}
    >
      {children}
    </MessageScrollerViewport>
  )
}

function ChatPanel({
  title = "Chat",
  headerActions,
  messages,
  renderMessage,
  children,
  onSend,
  draft: draftProp,
  defaultDraft = "",
  onDraftChange,
  loading = false,
  disabled = false,
  placeholder = "Type a message…",
  emptyState,
  className,
  side = "right",
  ...props
}: Omit<React.ComponentProps<typeof SidePanel>, "children"> & {
  title?: React.ReactNode
  headerActions?: React.ReactNode
  messages?: ChatPanelMessage[]
  renderMessage?: (message: ChatPanelMessage) => React.ReactNode
  children?: React.ReactNode
  onSend?: (value: string) => void | Promise<void>
  draft?: string
  defaultDraft?: string
  onDraftChange?: (value: string) => void
  loading?: boolean
  disabled?: boolean
  placeholder?: string
  emptyState?: React.ReactNode
}) {
  const [uncontrolledDraft, setUncontrolledDraft] = React.useState(defaultDraft)
  const [sending, setSending] = React.useState(false)
  const isControlled = draftProp !== undefined
  const draftValue = isControlled ? draftProp : uncontrolledDraft
  const composerDisabled = disabled || loading || sending

  function updateDraft(next: string) {
    if (!isControlled) {
      setUncontrolledDraft(next)
    }
    onDraftChange?.(next)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = draftValue.trim()
    if (!value || composerDisabled || !onSend) return
    setSending(true)
    try {
      await onSend(value)
      updateDraft("")
    } catch {
      // Caller surfaces errors (e.g. toast); keep draft for retry.
    } finally {
      setSending(false)
    }
  }

  return (
    <SidePanel side={side} className={className} {...props}>
      <SidePanelHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <div className="text-sm font-medium">{title}</div>
        {headerActions ? (
          <div className="flex items-center gap-1">{headerActions}</div>
        ) : null}
      </SidePanelHeader>

      <SidePanelContent className="overflow-hidden">
        <MessageScrollerProvider autoScroll>
          <MessageScroller>
            <ChatTranscriptViewport>
              <MessageScrollerContent className="gap-3 p-4">
                {children ??
                  (messages && messages.length > 0 ? (
                    messages.map((message) => (
                      <MessageScrollerItem key={message.id} messageId={message.id}>
                        {renderMessage ? (
                          renderMessage(message)
                        ) : (
                          <Message
                            align={message.role === "user" ? "end" : "start"}
                            data-role={message.role}
                          >
                            <MessageContent>
                              <Bubble variant={message.role === "user" ? "default" : "muted"}>
                                <BubbleContent>{message.content}</BubbleContent>
                              </Bubble>
                            </MessageContent>
                          </Message>
                        )}
                      </MessageScrollerItem>
                    ))
                  ) : (
                    (emptyState ?? (
                      <p className="text-muted-foreground text-sm">No messages yet.</p>
                    ))
                  ))}
              </MessageScrollerContent>
            </ChatTranscriptViewport>
            <MessageScrollerButton aria-label="Jump to latest message" />
          </MessageScroller>
        </MessageScrollerProvider>
      </SidePanelContent>

      <SidePanelFooter>
        <form
          className="flex items-center gap-2"
          onSubmit={handleSubmit}
        >
          <Input
            value={draftValue}
            onChange={(event) => updateDraft(event.target.value)}
            placeholder={placeholder}
            disabled={composerDisabled}
            aria-label="Message"
          />
          <Button
            type="submit"
            size="icon"
            disabled={composerDisabled || !draftValue.trim()}
            aria-label="Send message"
          >
            <SendIcon />
          </Button>
        </form>
      </SidePanelFooter>
    </SidePanel>
  )
}

export { ChatPanel }
export type { ChatPanelMessage }
