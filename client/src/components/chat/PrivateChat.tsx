"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { messageApi, safetyApi, type User } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { BlockButton } from "./BlockButton";
import { ChatWindow } from "./ChatWindow";
import { PersonName } from "./PersonName";

interface PrivateChatProps {
  person: User;
  conversationId: string;
}

export function PrivateChat({ person, conversationId }: PrivateChatProps) {
  const [isBlocked, setIsBlocked] = useState(false);

  useEffect(() => {
    safetyApi
      .isBlocked(person._id)
      .then(setIsBlocked)
      .catch((reason) =>
        toast.error(errorMessage(reason, "The block list did not load"))
      );
  }, [person._id]);

  const load = useCallback(
    () => messageApi.getMessages(conversationId),
    [conversationId]
  );
  const send = useCallback(
    (text: string) => messageApi.send(person._id, text),
    [person._id]
  );
  return (
    <ChatWindow
      header={
        <div className="flex items-center justify-between gap-2">
          <PersonName person={person} />
          <BlockButton
            person={person}
            isBlocked={isBlocked}
            onChange={setIsBlocked}
          />
        </div>
      }
      load={load}
      send={send}
      readOnlyText={
        isBlocked
          ? "You blocked this person. You cannot send messages to each other."
          : undefined
      }
    />
  );
}
