import { DynamicBreadcrumb } from "@/components/dynamic-breadcrumb";
import { NotificationPopover } from "@/components/notifications/notification-popover";
import { HelpNowPopover } from "@/components/safety/HelpNowPopover";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

interface AppShellProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ sidebar, children }: AppShellProps) {
  return (
    <SidebarProvider>
      {sidebar}
      <main className="w-full min-w-0 p-4">
        <div className="mb-2 flex items-center gap-2">
          <SidebarTrigger />
          <DynamicBreadcrumb />
          <div className="flex-1" />
          <HelpNowPopover />
          <NotificationPopover />
        </div>
        {children}
      </main>
    </SidebarProvider>
  );
}
