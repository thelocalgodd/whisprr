"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Button } from "@/components/ui/button";
import { groupApi, type Group } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

interface GroupChatProps {
  group: Group;
  onLeave: () => void;
}

export function GroupChat({ group, onLeave }: GroupChatProps) {
  const [canPost, setCanPost] = useState(true);

  useEffect(() => {
    groupApi
      .canPost(group._id)
      .then(setCanPost)
      .catch((reason) =>
        toast.error(errorMessage(reason, "Group details did not load"))
      );
  }, [group._id]);

  const load = useCallback(() => groupApi.getMessages(group._id), [group._id]);
  const send = useCallback(
    (text: string) => groupApi.send(group._id, text),
    [group._id]
  );

  const header = (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate font-semibold">{group.name}</h2>
        <Button variant="outline" size="sm" onClick={onLeave}>
          Leave group
        </Button>
      </div>
      {group.rules.length > 0 && (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">Group guidelines</summary>
          <ol className="list-decimal pl-5">
            {group.rules.map((rule) => (
              <li key={rule._id}>{rule.rule}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );

  return (
    <ChatWindow
      header={header}
      load={load}
      send={send}
      readOnlyText={
        canPost ? undefined : "You can read this group, but you cannot post."
      }
    />
  );
}
