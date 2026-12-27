import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CounselorInfo } from "@/lib/api";

export function CounselorStatusCard({ info }: { info: CounselorInfo }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Counselor verification</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="capitalize">
          Status: {info.verificationStatus?.replace("_", " ")}
        </p>
        <div className="flex flex-wrap gap-2">
          {info.specializations?.map((item) => (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ))}
          {info.certifications?.map((item) => (
            <Badge key={item._id} variant="secondary">
              {item.name}
            </Badge>
          ))}
        </div>
        <Button variant="outline" asChild>
          <Link href="/counselor/verification">Manage verification</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
