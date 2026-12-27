import { useCallback, useEffect, useRef, useState } from "react";
import type { CrisisResponse, Message, SentMessage } from "@/lib/api";
import { ApiError, errorMessage } from "@/utils/axios";

const POLL_MS = 4000;

interface ChatSource {
  load: () => Promise<Message[]>;
  send: (text: string) => Promise<SentMessage>;
}

/** Loads one chat and polls for new messages. The source must be memoized. */
export function useChat({ load, send }: ChatSource) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState<CrisisResponse | null>(null);
  const isCurrent = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const latest = await load();
      if (!isCurrent.current) return;
      setMessages(latest);
      setError(null);
    } catch (reason) {
      if (isCurrent.current) {
        setError(errorMessage(reason, "Messages did not load"));
      }
    } finally {
      if (isCurrent.current) setIsLoading(false);
    }
  }, [load]);

  useEffect(() => {
    isCurrent.current = true;
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      isCurrent.current = false;
      clearInterval(timer);
    };
  }, [refresh]);

  /** Returns false when the message was not sent. */
  const sendText = async (text: string) => {
    setIsSending(true);
    try {
      const sent = await send(text);
      if (sent.crisis) setCrisis(sent.crisis);
      await refresh();
      return true;
    } catch (reason) {
      setError(errorMessage(reason, "The message was not sent"));
      if (reason instanceof ApiError && reason.crisis) {
        setCrisis(reason.crisis);
      }
      return false;
    } finally {
      setIsSending(false);
    }
  };

  return {
    messages,
    isLoading,
    isSending,
    error,
    crisis,
    sendText,
    showCrisis: setCrisis,
    closeCrisis: () => setCrisis(null),
  };
}
