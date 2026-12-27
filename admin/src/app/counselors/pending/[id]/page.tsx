"use client";

import { use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { PageSection } from "@/components/page-section";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLoader } from "@/hooks/use-loader";
import { counselorApi } from "@/lib/api";

interface PageProps {
  params: Promise<{ id: string }>;
}

const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};

export default function PendingCounselorDetail({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const load = useCallback(async () => {
    const pending = await counselorApi.getPending();
    const found = pending.find((counselor) => counselor._id === id);
    if (!found) throw new Error("There is no pending application for this ID.");
    return found;
  }, [id]);
  const { data: counselor, error, run } = useLoader(load);
  const info = counselor?.counselorInfo;

  const decide = (action: () => Promise<void>) =>
    run(async () => {
      await action();
      router.push("/counselors/pending");
    });

  return (
    <PageSection
      title="Counselor Application"
      description="Whisprr does not check identity, license or background. The applicant wrote this information."
      error={error}
      isLoading={!counselor}
    >
      <Card>
        <CardHeader>
          <CardTitle>@{counselor?.username}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-sm text-muted-foreground">Specializations</h3>
            <p>{info?.specializations.join(", ")}</p>
          </div>
          <div>
            <h3 className="text-sm text-muted-foreground">Certifications</h3>
            {info?.certifications.length === 0 && <p>None</p>}
            <ul>
              {info?.certifications.map((item) => (
                <li key={item._id}>
                  {[item.name, item.issuer].filter(Boolean).join(", ")}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm text-muted-foreground">Documents</h3>
            {info?.verificationDocuments.length === 0 && <p>None</p>}
            {info?.verificationDocuments.map((name, index) => (
              <Button
                key={name}
                variant="outline"
                size="sm"
                onClick={() =>
                  run(async () =>
                    saveFile(await counselorApi.getDocument(id, index), name)
                  )
                }
              >
                Download document {index + 1}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => decide(() => counselorApi.approve(id))}
            >
              Approve
            </Button>
            <ReasonDialog
              label="Reject"
              title="Reject this application"
              onConfirm={(reason) =>
                decide(() => counselorApi.reject(id, reason))
              }
            />
          </div>
        </CardContent>
      </Card>
    </PageSection>
  );
}
