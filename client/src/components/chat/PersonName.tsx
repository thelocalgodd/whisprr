import { BadgeCheck } from "lucide-react";
import type { User } from "@/lib/api";

/** The mark means only that an administrator approved the account. */
export function PersonName({ person }: { person: User }) {
  return (
    <span className="flex items-center gap-2 font-semibold">
      <span className="truncate">{person.username}</span>
      {person.role === "counselor" && (
        <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
          {person.counselorInfo?.isVerified ? (
            <>
              <BadgeCheck className="h-4 w-4 text-blue-600" aria-hidden />
              Approved counselor
            </>
          ) : (
            "Counselor, not approved"
          )}
        </span>
      )}
    </span>
  );
}
