"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { Group } from "@/lib/api";

interface GroupListProps {
  groups: Group[];
  myGroupIds: string[];
  selectedId?: string;
  onSelect: (groupId: string) => void;
  isLoading: boolean;
  error: string | null;
}

export function GroupList({
  groups,
  myGroupIds,
  selectedId,
  onSelect,
  isLoading,
  error,
}: GroupListProps) {
  const [search, setSearch] = useState("");
  const visible = groups.filter((group) =>
    [group.name, group.description, ...group.tags]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="max-h-56 overflow-y-auto border-b md:max-h-none md:w-1/3 md:border-r md:border-b-0">
      <div className="border-b p-4">
        <h1 className="mb-2 text-xl font-bold">Support Groups</h1>
        <Input
          aria-label="Search groups"
          placeholder="Search groups or tags..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="p-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {isLoading && (
        <p className="p-4 text-sm text-muted-foreground">Loading groups...</p>
      )}
      {!isLoading && !error && visible.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">No groups found.</p>
      )}
      {visible.map((group) => (
        <button
          key={group._id}
          type="button"
          onClick={() => onSelect(group._id)}
          aria-current={selectedId === group._id}
          className="w-full space-y-1 border-b px-4 py-3 text-left hover:bg-accent aria-[current=true]:bg-accent"
        >
          <span className="flex items-center gap-2">
            <span className="truncate font-semibold">{group.name}</span>
            {myGroupIds.includes(group._id) && (
              <Badge variant="secondary">Joined</Badge>
            )}
          </span>
          <span className="line-clamp-2 text-sm text-muted-foreground">
            {group.description}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="h-3 w-3" aria-hidden />
            {group.statistics.totalMembers} members
          </span>
        </button>
      ))}
    </div>
  );
}
