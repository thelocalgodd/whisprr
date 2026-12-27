import { AppShell } from "@/components/layout/AppShell";
import { AppSidebar, type MenuItem } from "@/components/layout/AppSidebar";
import { RequireAuth } from "@/components/layout/RequireAuth";

const MENU: MenuItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Conversations", href: "/conversations" },
  { label: "Groups", href: "/groups" },
  { label: "Resources", href: "/resources" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <AppShell
        sidebar={
          <AppSidebar brand="whisprr" items={MENU} profileHref="/profile" />
        }
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
