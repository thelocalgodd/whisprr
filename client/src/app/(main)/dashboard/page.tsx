"use client";

import { DashboardView, type Stat } from "@/components/dashboard/DashboardView";
import { groupApi, resourceApi, type Conversation } from "@/lib/api";

const ACTIONS = [
  { title: "New conversation", href: "/conversations" },
  { title: "Browse groups", href: "/groups" },
  { title: "Read resources", href: "/resources" },
];

const loadStats = async (conversations: Conversation[]): Promise<Stat[]> => {
  const [groups, resources] = await Promise.all([
    groupApi.getMyGroups(),
    resourceApi.getResources(),
  ]);
  return [
    {
      title: "Private chats",
      value: conversations.filter((c) => c.type === "private").length,
      description: "Chats from the last 30 days",
    },
    {
      title: "My groups",
      value: groups.length,
      description: "Groups that you joined",
    },
    {
      title: "Resources",
      value: resources.length,
      description: "Articles and tools in the library",
    },
  ];
};

export default function DashboardPage() {
  return <DashboardView loadStats={loadStats} actions={ACTIONS} />;
}
