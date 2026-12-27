"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { safetyApi } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { Helplines } from "./Helplines";

export function HelpNowPopover() {
  const [result, setResult] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const alertAdmins = async () => {
    setIsSending(true);
    try {
      setResult(await safetyApi.panic());
    } catch (error) {
      setResult(
        `No alert was sent. ${errorMessage(error, "The request failed.")}`
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Popover onOpenChange={() => setResult(null)}>
      <PopoverTrigger asChild>
        <Button variant="destructive" size="sm">
          Get help now
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-3 text-sm" align="end">
        <p>
          <Helplines />
        </p>
        <p className="text-muted-foreground">
          You can also leave an alert for the Whisprr administrators. It
          contains your username. It does not call anyone.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={alertAdmins}
          disabled={isSending}
        >
          {isSending ? "Sending..." : "Alert the administrators"}
        </Button>
        {result && <p role="status">{result}</p>}
      </PopoverContent>
    </Popover>
  );
}
