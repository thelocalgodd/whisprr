"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface ReasonDialogProps {
  label: string;
  title: string;
  onConfirm: (reason: string) => void;
}

/** Asks for a reason. The server needs 10 to 500 characters for a ban. */
export function ReasonDialog({ label, title, onConfirm }: ReasonDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setIsOpen(false);
    onConfirm(reason.trim());
    setReason("");
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label htmlFor="reason" className="text-sm">
            Reason (10 to 500 characters)
          </label>
          <Input
            id="reason"
            value={reason}
            minLength={10}
            maxLength={500}
            onChange={(event) => setReason(event.target.value)}
            required
          />
          <Button
            type="submit"
            variant="destructive"
            disabled={reason.trim().length < 10}
          >
            {label}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
