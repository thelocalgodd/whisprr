import type { CrisisResponse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Helplines } from "./Helplines";

interface CrisisBannerProps {
  crisis: CrisisResponse;
  onClose: () => void;
}

export function CrisisBanner({ crisis, onClose }: CrisisBannerProps) {
  return (
    <div
      role="alert"
      className="m-4 space-y-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-950"
    >
      <p className="text-base font-semibold">You can get help now</p>
      <p>
        Your text has words that can mean you are in danger. Please talk to a
        person. <Helplines />
      </p>
      <p>
        {crisis.alertedAdmins > 0
          ? "Whisprr also saved an alert for an administrator. They may not see it soon."
          : "Whisprr could not alert an administrator."}{" "}
        Do not wait for a reply here.
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}
