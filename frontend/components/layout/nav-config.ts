import {
  Activity,
  BarChart3,
  Bell,
  BellRing,
  Building2,
  FileText,
  LayoutDashboard,
  Settings,
  UserCircle,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL: Role[] = ["SUPER_ADMIN", "OWNER", "FARMER", "TECHNICIAN", "FINANCE"];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/monitoring", label: "Live monitoring", icon: Activity },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/installations", label: "Installations", icon: Building2 },
      { href: "/alerts", label: "Alerts", icon: BellRing },
      { href: "/maintenance", label: "Maintenance", icon: Wrench },
    ],
  },
  {
    label: "Insights & finance",
    items: [
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/financing", label: "Financing", icon: Wallet, roles: ["SUPER_ADMIN", "OWNER", "FARMER", "FINANCE"] },
      { href: "/reports", label: "Reports", icon: FileText },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/users", label: "Users", icon: Users, roles: ["SUPER_ADMIN", "FINANCE", "OWNER"] },
      { href: "/website-cms", label: "Website CMS", icon: FileText, roles: ["SUPER_ADMIN"] },
      { href: "/settings", label: "Settings", icon: Settings, roles: ["SUPER_ADMIN"] },
      { href: "/notifications", label: "Notifications", icon: Bell },
      { href: "/profile", label: "Profile", icon: UserCircle, roles: ALL },
    ],
  },
];

export function navigationForRole(role: Role | null): NavGroup[] {
  if (!role) return [];
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function pageTitleForPath(pathname: string): string {
  const match = NAV_GROUPS.flatMap((group) => group.items).find((item) => isNavActive(pathname, item.href));
  if (match) return match.label;
  if (pathname.startsWith("/installations/")) return "Installation";
  if (pathname.startsWith("/maintenance/")) return "Maintenance request";
  if (pathname.startsWith("/financing/")) return "Financing application";
  return "Sunphora";
}
