"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import type { Role } from "@/lib/api";

interface RequireAuthProps {
  role?: Role;
  children: React.ReactNode;
}

/** Page navigation only. The server checks every request. */
export function RequireAuth({ role, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const isAllowed = Boolean(user && (!role || user.role === role));

  useEffect(() => {
    if (isLoading || isAllowed) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [isLoading, isAllowed, user, router]);

  if (!isAllowed) {
    return <p className="p-8 text-muted-foreground">Loading...</p>;
  }
  return <>{children}</>;
}
