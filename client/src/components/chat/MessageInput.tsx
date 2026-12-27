"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MessageInputProps {
  onSend: (text: string) => Promise<boolean>;
  isSending: boolean;
  maxLength: number;
}

export function MessageInput({
  onSend,
  isSending,
  maxLength,
}: MessageInputProps) {
  const [text, setText] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    if (await onSend(trimmed)) setText("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 border-t p-4">
      <Input
        aria-label="Message"
        placeholder="Type a message..."
        value={text}
        maxLength={maxLength}
        onChange={(event) => setText(event.target.value)}
        readOnly={isSending}
        autoComplete="off"
      />
      <Button
        type="submit"
        aria-label="Send message"
        disabled={isSending || !text.trim()}
      >
        <Send className="h-4 w-4" />
      </Button>
    </form>
  );
}
