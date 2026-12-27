"use client";

import Link from "next/link";
import { PageSection } from "@/components/page-section";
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
import { counselorApi } from "@/lib/api";

export default function PendingCounselorsPage() {
  const { data: counselors, error } = useLoader(counselorApi.getPending);

  return (
    <PageSection
      title="Pending Counselors"
      description="Read each application before you approve it."
      error={error}
      isLoading={!counselors}
    >
      <Card>
        <CardHeader>
          <CardTitle>Applications ({counselors?.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Counselor</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead>Specializations</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {counselors?.map((counselor) => (
                <TableRow key={counselor._id}>
                  <TableCell className="font-medium">
                    @{counselor.username}
                  </TableCell>
                  <TableCell>
                    {new Date(counselor.updatedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="space-x-1">
                    {counselor.counselorInfo.specializations.map((item) => (
                      <Badge key={item} variant="outline">
                        {item}
                      </Badge>
                    ))}
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/counselors/pending/${counselor._id}`}>
                        Review
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {counselors?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No pending counselor applications found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageSection>
  );
}
