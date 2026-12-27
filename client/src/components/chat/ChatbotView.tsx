"use client";

import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";
import { CrisisBanner } from "@/components/safety/CrisisBanner";
import { Card } from "@/components/ui/card";
import {
  chatbotApi,
  type ChatbotTurn,
  type CrisisResponse,
} from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { MessageBubble } from "./MessageBubble";
import { MessageInput } from "./MessageInput";

const MAX_LENGTH = 2000;
const WELCOME: ChatbotTurn = {
  role: "assistant",
  content:
    "Hello. I am an automated program, not a person. How are you feeling today?",
};

const describeMode = (aiEnabled: boolean | null) => {
  if (aiEnabled === null) return "Checking how the bot works...";
  return aiEnabled
    ? "Your messages go to Groq, an AI company outside Whisprr. Do not write names or contact details. Whisprr does not store this chat."
    : "The AI service is off. The bot has only a few fixed replies. Whisprr does not store this chat.";
};

export function ChatbotView() {
  const [turns, setTurns] = useState<ChatbotTurn[]>([WELCOME]);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState<CrisisResponse | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatbotApi
      .isAiEnabled()
      .then(setAiEnabled)
      .catch((reason) => setError(errorMessage(reason, "The bot is offline")));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);

  const handleSend = async (text: string) => {
    setIsSending(true);
    setError(null);
    try {
      const response = await chatbotApi.send(text, turns);
      setTurns((previous) => [
        ...previous,
        { role: "user", content: text },
        { role: "assistant", content: response.reply },
      ]);
      if (response.crisis) setCrisis(response.crisis);
      return true;
    } catch (reason) {
      setError(errorMessage(reason, "The message was not sent"));
      return false;
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Card className="flex h-[calc(100vh-10rem)] w-full flex-col gap-0 overflow-hidden p-0 shadow-none">
      <div className="border-b px-4 py-3">
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <Bot className="h-6 w-6 text-blue-600" aria-hidden />
          Whisprr Bot (automated)
        </h1>
        <p className="text-sm text-muted-foreground">
          {describeMode(aiEnabled)}
        </p>
      </div>
      {crisis && (
        <CrisisBanner crisis={crisis} onClose={() => setCrisis(null)} />
      )}
      {error && (
        <p role="alert" className="px-4 pt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
        {turns.map((turn, index) => (
          <MessageBubble
            key={index}
            isOwn={turn.role === "user"}
            text={turn.content}
          />
        ))}
        <div ref={endRef} />
      </div>
      <MessageInput
        onSend={handleSend}
        isSending={isSending || aiEnabled === null}
        maxLength={MAX_LENGTH}
      />
    </Card>
  );
}
