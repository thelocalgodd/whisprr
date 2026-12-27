"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { groupApi, type Group } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { GroupChat } from "./GroupChat";
import { GroupDetails } from "./GroupDetails";
import { GroupList } from "./GroupList";

interface GroupsViewProps {
  initialGroupId?: string;
}

export function GroupsView({ initialGroupId }: GroupsViewProps) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [myGroupIds, setMyGroupIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState(initialGroupId);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    try {
      const [open, mine] = await Promise.all([
        groupApi.getGroups(),
        groupApi.getMyGroups(),
      ]);
      const mineIds = mine.map((group) => group._id);
      setGroups([...mine, ...open.filter((g) => !mineIds.includes(g._id))]);
      setMyGroupIds(mineIds);
      setError(null);
    } catch (reason) {
      setError(errorMessage(reason, "Groups did not load"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const changeMembership = async (action: () => Promise<void>) => {
    try {
      await action();
      await loadGroups();
    } catch (reason) {
      setError(errorMessage(reason, "The change was not saved"));
    }
  };

  const selected = groups.find((group) => group._id === selectedId);
  const isMember = selected && myGroupIds.includes(selected._id);

  return (
    <Card className="h-[calc(100vh-10rem)] w-full overflow-hidden p-0 shadow-none">
      <div className="flex h-full flex-col md:flex-row">
        <GroupList
          groups={groups}
          myGroupIds={myGroupIds}
          selectedId={selectedId}
          onSelect={setSelectedId}
          isLoading={isLoading}
          error={error}
        />
        {!selected && (
          <p className="m-auto p-8 text-center text-muted-foreground">
            Select a group.
          </p>
        )}
        {selected && isMember && (
          <GroupChat
            key={selected._id}
            group={selected}
            onLeave={() =>
              changeMembership(() => groupApi.leave(selected._id))
            }
          />
        )}
        {selected && !isMember && (
          <GroupDetails
            group={selected}
            onJoin={() => changeMembership(() => groupApi.join(selected._id))}
          />
        )}
      </div>
    </Card>
  );
}
