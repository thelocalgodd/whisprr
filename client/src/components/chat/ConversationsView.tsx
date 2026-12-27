"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { counselorApi, messageApi, type User } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { PersonName } from "./PersonName";
import { PrivateChat } from "./PrivateChat";

interface PersonListProps {
  title: string;
  emptyText: string;
  people: User[];
  selectedId?: string;
  onSelect: (person: User) => void;
}

function PersonList({
  title,
  emptyText,
  people,
  selectedId,
  onSelect,
}: PersonListProps) {
  return (
    <section>
      <h2 className="px-4 pt-4 pb-1 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {people.length === 0 && (
        <p className="px-4 py-2 text-sm text-muted-foreground">{emptyText}</p>
      )}
      {people.map((person) => (
        <button
          key={person._id}
          type="button"
          onClick={() => onSelect(person)}
          aria-current={selectedId === person._id}
          className="w-full px-4 py-2 text-left hover:bg-accent aria-[current=true]:bg-accent"
        >
          <PersonName person={person} />
        </button>
      ))}
    </section>
  );
}

const conversationIdFor = (a: string, b: string) => [a, b].sort().join("-");

interface ConversationsViewProps {
  initialConversationId?: string;
}

export function ConversationsView({
  initialConversationId,
}: ConversationsViewProps) {
  const { user } = useAuth();
  const [people, setPeople] = useState<User[]>([]);
  const [counselors, setCounselors] = useState<User[]>([]);
  const [selected, setSelected] = useState<User | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const isCounselor = user?.role === "counselor";

  useEffect(() => {
    if (!user) return;
    const loadPeople = async () => {
      try {
        const [conversations, verified] = await Promise.all([
          messageApi.getConversations(),
          isCounselor ? [] : counselorApi.getVerified(),
        ]);
        const privateChats = conversations.filter((c) => c.type === "private");
        const others = privateChats.flatMap((c) =>
          c.participants.filter((p) => p._id !== user._id)
        );
        setPeople(others);
        setCounselors(
          verified.filter((c) => !others.some((p) => p._id === c._id))
        );
        const initial = privateChats.find((c) => c._id === initialConversationId);
        setSelected(
          initial?.participants.find((p) => p._id !== user._id) ?? null
        );
      } catch (reason) {
        setError(errorMessage(reason, "Conversations did not load"));
      }
    };
    loadPeople();
  }, [user, isCounselor, initialConversationId]);

  if (!user) return null;

  const matches = (person: User) =>
    person.username.toLowerCase().includes(search.toLowerCase());

  return (
    <Card className="h-[calc(100vh-10rem)] w-full overflow-hidden p-0 shadow-none">
      <div className="flex h-full flex-col md:flex-row">
        <div className="max-h-56 overflow-y-auto border-b md:max-h-none md:w-1/3 md:border-r md:border-b-0">
          <div className="border-b p-4">
            <h1 className="mb-2 text-xl font-bold">Conversations</h1>
            <Input
              aria-label="Search people"
              placeholder="Search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="p-4 text-sm text-destructive">
              {error}
            </p>
          )}
          {!isCounselor && (
            <Link
              href="/conversations/whisprr-bot"
              className="flex items-center gap-2 px-4 py-3 font-semibold hover:bg-accent"
            >
              <Bot className="h-5 w-5" aria-hidden />
              Whisprr Bot (automated)
            </Link>
          )}
          <PersonList
            title="Your chats"
            emptyText="No chats yet."
            people={people.filter(matches)}
            selectedId={selected?._id}
            onSelect={setSelected}
          />
          {!isCounselor && (
            <PersonList
              title="Start a chat with an approved counselor"
              emptyText="No other approved counselor is available."
              people={counselors.filter(matches)}
              selectedId={selected?._id}
              onSelect={setSelected}
            />
          )}
        </div>
        {selected ? (
          <PrivateChat
            key={selected._id}
            person={selected}
            conversationId={conversationIdFor(user._id, selected._id)}
          />
        ) : (
          <p className="m-auto p-8 text-center text-muted-foreground">
            Select a person to open a chat.
          </p>
        )}
      </div>
    </Card>
  );
}
