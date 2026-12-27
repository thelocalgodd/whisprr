"use client";

import Link from "next/link";
import { PageSection } from "@/components/page-section";
import { ReasonDialog } from "@/components/reason-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLoader } from "@/hooks/use-loader";
import { userApi } from "@/lib/api";

export default function UsersPage() {
  const { data: users, error, run } = useLoader(userApi.getUsers);

  return (
    <PageSection
      title="Users"
      description="The newest 100 accounts."
      error={error}
      isLoading={!users}
    >
      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.map((user) => (
                <TableRow key={user._id}>
                  <TableCell className="font-medium">{user.username}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{user.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.isBanned ? "destructive" : "default"}>
                      {user.isBanned ? "banned" : "active"}
                    </Badge>
                  </TableCell>
                  <TableCell className="space-x-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/users/${user._id}`}>View</Link>
                    </Button>
                    {user.isBanned && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => run(() => userApi.unban(user._id))}
                      >
                        Remove ban
                      </Button>
                    )}
                    {!user.isBanned && user.role !== "admin" && (
                      <ReasonDialog
                        label="Ban"
                        title={`Ban ${user.username} permanently`}
                        onConfirm={(reason) =>
                          run(() => userApi.ban(user._id, reason))
                        }
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageSection>
  );
}
