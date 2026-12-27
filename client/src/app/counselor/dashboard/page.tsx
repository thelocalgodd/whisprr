"use client";

import { DashboardView, type Stat } from "@/components/dashboard/DashboardView";
import { counselorApi } from "@/lib/api";

const ACTIONS = [
  { title: "Open conversations", href: "/counselor/conversations" },
  { title: "Browse groups", href: "/counselor/groups" },
  { title: "Read resources", href: "/counselor/resources" },
];

const loadStats = async (): Promise<Stat[]> => {
  const stats = await counselorApi.getStats();
  return [
    {
      title: "Verification",
      value: stats.verificationStatus.replace("_", " "),
      description: "An administrator reviews each application",
    },
    {
      title: "Messages sent",
      value: stats.totalMessages,
      description: "Private and group messages",
    },
    {
      title: "Sessions",
      value: stats.totalSessions,
      description: "Recorded sessions",
    },
  ];
};

export default function CounselorDashboardPage() {
  return <DashboardView loadStats={loadStats} actions={ACTIONS} />;
}
