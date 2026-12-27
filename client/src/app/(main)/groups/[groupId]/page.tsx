import { GroupsView } from "@/components/groups/GroupsView";

interface PageProps {
  params: Promise<{ groupId: string }>;
}

export default async function GroupPage({ params }: PageProps) {
  const { groupId } = await params;
  return <GroupsView initialGroupId={groupId} />;
}
