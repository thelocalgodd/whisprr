import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FlaggedMessage, ModerationAction } from "@/lib/api";

const ACTIONS: { action: ModerationAction; label: string }[] = [
  { action: "approve", label: "Mark reviewed" },
  { action: "warn", label: "Warn sender" },
  { action: "hide", label: "Hide" },
  { action: "delete", label: "Delete" },
];

interface FlaggedMessageCardProps {
  message: FlaggedMessage;
  onAction: (action: ModerationAction) => void;
}

export function FlaggedMessageCard({
  message,
  onAction,
}: FlaggedMessageCardProps) {
  const target = message.group?.name ?? message.recipient?.username;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {message.sender?.username ?? "Deleted user"} to{" "}
          {target ?? "deleted chat"}
          {message.crisis.detected && (
            <Badge variant="destructive">
              crisis: {message.crisis.severity}
            </Badge>
          )}
          {message.moderation.action !== "none" && (
            <Badge variant="secondary">
              last action: {message.moderation.action}
            </Badge>
          )}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {new Date(message.createdAt).toLocaleString()}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
          {message.content.text}
        </p>
        {message.reports.map((report) => (
          <p key={report._id} className="text-sm">
            <strong>Report ({report.status}):</strong> {report.reason}
            {report.description && `. ${report.description}`}
          </p>
        ))}
        {!message.isDeleted && (
          <div className="flex flex-wrap gap-2">
            {ACTIONS.map(({ action, label }) => (
              <Button
                key={action}
                size="sm"
                variant={action === "delete" ? "destructive" : "outline"}
                onClick={() => onAction(action)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
