"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { messageApi, type Conversation } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

export interface Stat {
  title: string;
  value: number | string;
  description: string;
}

interface DashboardViewProps {
  /** Must be a stable function. */
  loadStats: (conversations: Conversation[]) => Promise<Stat[]>;
  actions: { title: string; href: string }[];
}

const RECENT_COUNT = 3;

export function DashboardView({ loadStats, actions }: DashboardViewProps) {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stat[]>([]);
  const [recent, setRecent] = useState<Conversation[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const conversations = await messageApi.getConversations();
        setRecent(
          conversations.filter((c) => c.lastMessage).slice(0, RECENT_COUNT)
        );
        setStats(await loadStats(conversations));
      } catch (reason) {
        setError(errorMessage(reason, "The dashboard did not load"));
      }
    };
    load();
  }, [loadStats]);

  const nameOf = (conversation: Conversation) =>
    conversation.name ||
    conversation.participants.find((p) => p._id !== user?._id)?.username ||
    "Private chat";

  return (
    <div className="space-y-8 p-2 sm:p-6">
      <h1 className="text-3xl font-bold tracking-tight">
        Welcome, {user?.profile?.displayName || user?.username}
      </h1>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader>
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold capitalize">{stat.value}</p>
              <p className="text-xs text-muted-foreground">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center justify-between rounded-lg bg-muted p-3 font-semibold hover:bg-accent"
              >
                {action.title}
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Your latest chats and groups.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recent.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No recent activity.
              </p>
            )}
            {recent.map((conversation) => (
              <div key={conversation._id}>
                <p className="font-medium">{nameOf(conversation)}</p>
                <p className="text-sm text-muted-foreground">
                  {conversation.lastMessage &&
                    new Date(
                      conversation.lastMessage.createdAt
                    ).toLocaleDateString()}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
