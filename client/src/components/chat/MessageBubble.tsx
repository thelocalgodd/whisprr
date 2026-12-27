interface MessageBubbleProps {
  isOwn: boolean;
  text: string;
  name?: string;
  sentAt?: string;
  /** Controls below the text, for example the report button. */
  actions?: React.ReactNode;
}

const formatTime = (value: string) =>
  new Date(value).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function MessageBubble({
  isOwn,
  text,
  name,
  sentAt,
  actions,
}: MessageBubbleProps) {
  return (
    <div className={`mb-4 flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-xs rounded-lg p-3 md:max-w-md ${
          isOwn ? "bg-primary text-primary-foreground" : "bg-muted"
        }`}
      >
        {name && !isOwn && <p className="mb-1 text-xs font-semibold">{name}</p>}
        <p className="text-sm break-words whitespace-pre-wrap">{text}</p>
        {sentAt && (
          <p className="mt-1 text-xs opacity-70">{formatTime(sentAt)}</p>
        )}
        {actions}
      </div>
    </div>
  );
}
