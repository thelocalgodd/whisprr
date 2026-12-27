"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { safetyApi, type User } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

interface BlockButtonProps {
  person: User;
  isBlocked: boolean;
  onChange: (isBlocked: boolean) => void;
}

export function BlockButton({ person, isBlocked, onChange }: BlockButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      await (isBlocked
        ? safetyApi.unblock(person._id)
        : safetyApi.block(person._id));
      onChange(!isBlocked);
      setIsOpen(false);
    } catch (reason) {
      toast.error(errorMessage(reason, "The change was not saved"));
    } finally {
      setIsSaving(false);
    }
  };

  if (isBlocked) {
    return (
      <Button variant="outline" size="sm" onClick={save} disabled={isSaving}>
        Unblock
      </Button>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          Block
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="space-y-3 text-sm">
        <p className="font-semibold">Block {person.username}?</p>
        <p>
          You cannot send private messages to each other. You still see each
          other&apos;s messages in shared groups. A block is not a report.
        </p>
        <Button
          variant="destructive"
          size="sm"
          onClick={save}
          disabled={isSaving}
        >
          {isSaving ? "Saving..." : "Confirm block"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
