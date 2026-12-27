"use client";

import { useCallback } from "react";
import { messageApi, type User } from "@/lib/api";
import { ChatWindow } from "./ChatWindow";
import { PersonName } from "./PersonName";

interface PrivateChatProps {
  person: User;
  conversationId: string;
}

export function PrivateChat({ person, conversationId }: PrivateChatProps) {
  const load = useCallback(
    () => messageApi.getMessages(conversationId),
    [conversationId]
  );
  const send = useCallback(
    (text: string) => messageApi.send(person._id, text),
    [person._id]
  );
  return (
    <ChatWindow header={<PersonName person={person} />} load={load} send={send} />
  );
}
