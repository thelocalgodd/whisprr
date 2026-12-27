"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Group } from "@/lib/api";

interface GroupDetailsProps {
  group: Group;
  onJoin: () => Promise<void>;
}

export function GroupDetails({ group, onJoin }: GroupDetailsProps) {
  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async () => {
    setIsJoining(true);
    await onJoin();
    setIsJoining(false);
  };

  return (
    <div className="m-auto max-w-md space-y-4 p-8 text-center">
      <h2 className="text-xl font-bold">{group.name}</h2>
      <p className="text-muted-foreground">{group.description}</p>
      {group.settings.requiresApproval ? (
        <p className="text-sm">This group does not accept new members now.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Other members can see your username and your messages.
          </p>
          <Button onClick={handleJoin} disabled={isJoining}>
            {isJoining ? "Joining..." : "Join group"}
          </Button>
        </>
      )}
    </div>
  );
}
