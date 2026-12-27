"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Helplines } from "@/components/safety/Helplines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  safetyApi,
  type CrisisResponse,
  type ReportReason,
} from "@/lib/api";
import { errorMessage } from "@/utils/axios";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "harassment", label: "Harassment" },
  { value: "threatening_behavior", label: "Threats" },
  { value: "hate_speech", label: "Hate speech" },
  { value: "inappropriate_content", label: "Inappropriate content" },
  { value: "self_harm", label: "I worry about this person's safety" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
];

interface ReportMessageProps {
  messageId: string;
  senderName: string;
  /** The text of the report itself can contain a crisis phrase. */
  onCrisis: (crisis: CrisisResponse) => void;
}

export function ReportMessage({
  messageId,
  senderName,
  onCrisis,
}: ReportMessageProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      const crisis = await safetyApi.reportMessage(
        messageId,
        reason,
        description.trim()
      );
      setIsOpen(false);
      setDescription("");
      toast.success("Report saved. A moderator may not see it soon.");
      if (crisis) onCrisis(crisis);
    } catch (failure) {
      setError(errorMessage(failure, "The report was not saved"));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Report message from ${senderName}`}
          className="mt-1 text-xs underline opacity-70 hover:opacity-100"
        >
          Report
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 text-sm">
        <form onSubmit={handleSubmit} className="space-y-3">
          <p>
            Administrators and approved counselors can read this message and
            your report. Whisprr does not tell {senderName} who reported it.
          </p>
          <p className="text-muted-foreground">
            If a person is in danger, do not wait for a review. <Helplines />
          </p>
          <div className="grid gap-2">
            <Label htmlFor={`reason-${messageId}`}>Reason</Label>
            <select
              id={`reason-${messageId}`}
              value={reason}
              onChange={(event) =>
                setReason(event.target.value as ReportReason)
              }
              className="h-9 rounded-md border bg-transparent px-2"
            >
              {REASONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`description-${messageId}`}>
              What happened? (10 to 500 characters)
            </Label>
            <Input
              id={`description-${messageId}`}
              value={description}
              minLength={10}
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button
            type="submit"
            size="sm"
            disabled={isSending || description.trim().length < 10}
          >
            {isSending ? "Sending..." : "Send report"}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
