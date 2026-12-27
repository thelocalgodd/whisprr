"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { counselorApi, type CounselorInfo } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

type Status = NonNullable<CounselorInfo["verificationStatus"]>;

const STATUS_TEXT: Record<Status, string> = {
  not_submitted: "You have not applied.",
  pending: "An administrator must review your application.",
  approved: "An administrator approved your account.",
  rejected: "An administrator rejected your application. You can apply again.",
};

const toFormData = (form: HTMLFormElement) => {
  const input = new FormData(form);
  const result = new FormData();
  const specializations = String(input.get("specializations"))
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  result.set("specializations", JSON.stringify(specializations));

  const name = String(input.get("certification")).trim();
  const issuer = String(input.get("issuer")).trim();
  if (name) result.set("certifications", JSON.stringify([{ name, issuer }]));

  const document = input.get("document");
  if (document instanceof File && document.size > 0) {
    result.set("documents", document);
  }
  return result;
};

export default function CounselorVerificationPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    counselorApi
      .getVerificationStatus()
      .then(setStatus)
      .catch((reason) => setError(errorMessage(reason, "Status did not load")));
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      await counselorApi.applyForVerification(toFormData(event.currentTarget));
      setStatus("pending");
    } catch (reason) {
      setError(errorMessage(reason, "The application was not sent"));
    } finally {
      setIsSending(false);
    }
  };

  const canApply = status === "not_submitted" || status === "rejected";

  return (
    <div className="max-w-2xl space-y-6 p-2 md:p-6">
      <h1 className="text-2xl font-bold tracking-tight">
        Counselor Verification
      </h1>
      <p className="text-sm text-muted-foreground">
        An administrator reads each application and decides. Whisprr does not
        check your identity, your license or your background. Users cannot chat
        with you from the counselor list before approval.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
          <CardDescription role="status">
            {status ? STATUS_TEXT[status] : "Loading..."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {canApply && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="specializations">
                  Specializations, separated by commas
                </Label>
                <Input
                  id="specializations"
                  name="specializations"
                  placeholder="anxiety, stress"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="certification">
                  Training or certificate (optional)
                </Label>
                <Input id="certification" name="certification" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="issuer">Issuing organization (optional)</Label>
                <Input id="issuer" name="issuer" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="document">Document (optional)</Label>
                <Input
                  id="document"
                  name="document"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                  aria-describedby="document-help"
                />
                <p id="document-help" className="text-xs text-muted-foreground">
                  This is a prototype. Upload a sample file only. The server
                  stores it without encryption, and administrators can open it.
                </p>
              </div>
              <Button type="submit" disabled={isSending}>
                {isSending ? "Sending..." : "Send application"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
