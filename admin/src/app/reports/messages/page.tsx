"use client";

import { FlaggedMessageCard } from "@/components/flagged-message-card";
import { PageSection } from "@/components/page-section";
import { useLoader } from "@/hooks/use-loader";
import { moderationApi } from "@/lib/api";

export default function MessageReportsPage() {
  const { data: messages, error, run } = useLoader(moderationApi.getFlagged);

  return (
    <PageSection
      title="Message Reports"
      description="Messages with a crisis phrase, a flag or a user report. Newest first."
      error={error}
      isLoading={!messages}
    >
      {messages?.length === 0 && (
        <p className="text-muted-foreground">No message reports found</p>
      )}
      {messages?.map((message) => (
        <FlaggedMessageCard
          key={message._id}
          message={message}
          onAction={(action) =>
            run(() => moderationApi.moderate(message._id, action))
          }
        />
      ))}
    </PageSection>
  );
}
