import {
  BookOpen,
  Code2,
  CreditCard,
  Inbox,
  LayoutDashboard,
  Paintbrush,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const WORKSPACE_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Inbox", href: "/dashboard/inbox", icon: Inbox },
  { label: "Leads", href: "/dashboard/leads", icon: Users },
];

/** Shown to admins only; the server enforces the same rule. */
export const ADMIN_NAV: NavItem[] = [
  {
    label: "Knowledge base",
    href: "/dashboard/knowledge-base",
    icon: BookOpen,
  },
  { label: "Customizer", href: "/dashboard/customizer", icon: Paintbrush },
  { label: "Team", href: "/dashboard/team", icon: ShieldCheck },
  { label: "Billing", href: "/dashboard/billing", icon: CreditCard },
  { label: "Install", href: "/dashboard/install", icon: Code2 },
];
