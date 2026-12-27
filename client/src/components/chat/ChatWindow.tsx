"use client";

import { useEffect, useRef } from "react";
import { CrisisBanner } from "@/components/safety/CrisisBanner";
import { useAuth } from "@/contexts/AuthContext";
import { useChat } from "@/hooks/use-chat";
import type { Message, SentMessage } from "@/lib/api";
import { MessageBubble } from "./MessageBubble";
import { MessageInput } from "./MessageInput";
import { ReportMessage } from "./ReportMessage";

const MAX_LENGTH = 4000;

interface ChatWindowProps {
  header: React.ReactNode;
  load: () => Promise<Message[]>;
  send: (text: string) => Promise<SentMessage>;
  /** Shown in place of the message box when the user cannot post. */
  readOnlyText?: string;
}

/** Give this component a key per chat, so that a new chat starts empty. */
export function ChatWindow({
  header,
  load,
  send,
  readOnlyText,
}: ChatWindowProps) {
  const { user } = useAuth();
  const chat = useChat({ load, send });
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = chat.messages.at(-1)?._id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [lastId]);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="border-b px-4 py-3">{header}</div>
      {chat.crisis && (
        <CrisisBanner crisis={chat.crisis} onClose={chat.closeCrisis} />
      )}
      {chat.error && (
        <p role="alert" className="px-4 pt-3 text-sm text-destructive">
          {chat.error}
        </p>
      )}
      <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
        {chat.isLoading && (
          <p className="text-muted-foreground">Loading messages...</p>
        )}
        {!chat.isLoading && chat.messages.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">
            No messages yet.
          </p>
        )}
        {chat.messages.map((message) => (
          <MessageBubble
            key={message._id}
            isOwn={message.sender?._id === user?._id}
            name={message.sender?.username ?? "Deleted user"}
            text={message.content.text ?? ""}
            sentAt={message.createdAt}
            actions={
              message.sender?._id !== user?._id && (
                <ReportMessage
                  messageId={message._id}
                  senderName={message.sender?.username ?? "Deleted user"}
                  onCrisis={chat.showCrisis}
                />
              )
            }
          />
        ))}
        <div ref={endRef} />
      </div>
      {readOnlyText ? (
        <p className="border-t p-4 text-sm text-muted-foreground">
          {readOnlyText}
        </p>
      ) : (
        <MessageInput
          onSend={chat.sendText}
          isSending={chat.isSending}
          maxLength={MAX_LENGTH}
        />
      )}
    </div>
  );
}
