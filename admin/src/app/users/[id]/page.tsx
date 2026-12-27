"use client";

import { use, useCallback } from "react";
import { PageSection } from "@/components/page-section";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLoader } from "@/hooks/use-loader";
import { userApi } from "@/lib/api";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function UserDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const load = useCallback(() => userApi.getUser(id), [id]);
  const { data, error, run } = useLoader(load);
  const user = data?.user;

  const facts = data
    ? [
        ["Username", data.user.username],
        ["Role", data.user.role],
        ["Status", data.user.isBanned ? "Banned" : "Active"],
        ["Ban reason", data.user.isBanned ? data.user.banReason : undefined],
        [
          "Approved counselor",
          data.user.role === "counselor"
            ? data.user.counselorInfo?.isVerified
              ? "Yes"
              : "No"
            : undefined,
        ],
        ["Member since", new Date(data.user.createdAt).toLocaleDateString()],
        ["Groups", String(data.activity.memberGroups.length)],
        [
          "Last message",
          data.activity.recentMessages[0]
            ? new Date(
                data.activity.recentMessages[0].createdAt
              ).toLocaleDateString()
            : "None",
        ],
      ].filter(([, value]) => value)
    : [];

  return (
    <PageSection title="User" error={error} isLoading={!data}>
      <Card>
        <CardHeader>
          <CardTitle>User Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {user?.isBanned && (
            <Button size="sm" onClick={() => run(() => userApi.unban(id))}>
              Remove ban
            </Button>
          )}
          {user && !user.isBanned && user.role !== "admin" && (
            <ReasonDialog
              label="Ban"
              title={`Ban ${user.username} permanently`}
              onConfirm={(reason) => run(() => userApi.ban(id, reason))}
            />
          )}
        </CardContent>
      </Card>
    </PageSection>
  );
}
