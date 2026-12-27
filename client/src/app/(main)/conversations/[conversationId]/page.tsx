import { ConversationsView } from "@/components/chat/ConversationsView";

interface PageProps {
  params: Promise<{ conversationId: string }>;
}

export default async function ConversationPage({ params }: PageProps) {
  const { conversationId } = await params;
  return <ConversationsView initialConversationId={conversationId} />;
}
