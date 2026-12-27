"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getToken } from "@/lib/session";
import { AdminSidebar } from "./admin-sidebar";
import { DynamicBreadcrumb } from "./dynamic-breadcrumb";
import { NotificationsPopover } from "./notifications-popover";

/** Page navigation only. The server checks the role on every request. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hasToken, setHasToken] = useState(false);
  const isLogin = pathname === "/login";

  useEffect(() => {
    const found = Boolean(getToken());
    setHasToken(found);
    if (!found && !isLogin) router.replace("/login");
  }, [pathname, isLogin, router]);

  if (isLogin) return <main className="p-6">{children}</main>;
  if (!hasToken) return <p className="p-6">Loading...</p>;

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-6">
        <div className="mb-4 flex items-center justify-between">
          <DynamicBreadcrumb />
          <NotificationsPopover />
        </div>
        {children}
      </main>
    </div>
  );
}
