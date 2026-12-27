import { AppShell } from "@/components/layout/AppShell";
import { AppSidebar, type MenuItem } from "@/components/layout/AppSidebar";
import { RequireAuth } from "@/components/layout/RequireAuth";

const MENU: MenuItem[] = [
  { label: "Dashboard", href: "/counselor/dashboard" },
  { label: "Conversations", href: "/counselor/conversations" },
  { label: "Groups", href: "/counselor/groups" },
  { label: "Resources", href: "/counselor/resources" },
  { label: "Verification", href: "/counselor/verification" },
];

const BRAND = (
  <span className="text-xl">
    whisprr<span className="text-blue-600">counselor</span>
  </span>
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth role="counselor">
      <AppShell
        sidebar={
          <AppSidebar
            brand={BRAND}
            items={MENU}
            profileHref="/counselor/profile"
          />
        }
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
