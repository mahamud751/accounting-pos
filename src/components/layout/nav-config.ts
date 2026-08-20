import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  Truck,
  FileMinus,
  Wallet,
  Landmark,
  BookOpen,
  ListChecks,
  ScrollText,
  BarChart3,
  TrendingUp,
  Scale,
  Clock,
  Settings,
  Building2,
  Tags,
  Percent,
  Hash,
  UserCog,
  History,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Sales",
    items: [
      { label: "Customers", href: "/sales/customers", icon: Users },
      { label: "Invoices", href: "/sales/invoices", icon: FileText },
      { label: "Receipts", href: "/sales/receipts", icon: Receipt },
    ],
  },
  {
    label: "Purchases",
    items: [
      { label: "Vendors", href: "/purchases/vendors", icon: Truck },
      { label: "Bills", href: "/purchases/bills", icon: FileMinus },
      { label: "Payments", href: "/purchases/payments", icon: Wallet },
    ],
  },
  {
    label: "Banking",
    items: [{ label: "Accounts", href: "/banking/accounts", icon: Landmark }],
  },
  {
    label: "Accounting",
    items: [
      { label: "Chart of Accounts", href: "/accounting/chart-of-accounts", icon: BookOpen },
      { label: "Journals", href: "/accounting/journals", icon: ListChecks },
      { label: "General Ledger", href: "/accounting/ledger", icon: ScrollText },
      { label: "Periods", href: "/accounting/periods", icon: Clock },
    ],
  },
  {
    label: "Reports",
    items: [
      { label: "Profit & Loss", href: "/reports/profit-loss", icon: TrendingUp },
      { label: "Balance Sheet", href: "/reports/balance-sheet", icon: Scale },
      { label: "Trial Balance", href: "/reports/trial-balance", icon: BarChart3 },
      { label: "AR Aging", href: "/reports/ar-aging", icon: Users },
      { label: "AP Aging", href: "/reports/ap-aging", icon: Truck },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Company", href: "/settings/company", icon: Building2 },
      { label: "Cost Centers", href: "/settings/cost-centers", icon: Tags },
      { label: "Tax Codes", href: "/settings/tax-codes", icon: Percent },
      { label: "Sequences", href: "/settings/sequences", icon: Hash },
      { label: "Users & Roles", href: "/settings/users", icon: UserCog },
      { label: "Audit Log", href: "/settings/audit-log", icon: History },
    ],
  },
];

export const SETTINGS_ICON: LucideIcon = Settings;
