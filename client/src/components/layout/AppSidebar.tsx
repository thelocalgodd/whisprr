"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";

export interface MenuItem {
  label: string;
  href: string;
}

interface AppSidebarProps {
  brand: React.ReactNode;
  items: MenuItem[];
  profileHref: string;
}

export function AppSidebar({ brand, items, profileHref }: AppSidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();

  return (
    <Sidebar>
      <SidebarHeader className="mx-4 mt-20">
        <p className="text-2xl font-bold">{brand}</p>
      </SidebarHeader>
      <SidebarContent className="mx-4 mt-8">
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith(item.href)}
                className="my-0.5 px-2 font-semibold"
              >
                <Link href={item.href}>{item.label}</Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <Button asChild variant="outline" className="w-full">
              <Link href={profileHref}>Profile</Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="destructive" className="w-full" onClick={logout}>
              Sign Out
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
