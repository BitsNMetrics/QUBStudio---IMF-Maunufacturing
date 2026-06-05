import type { UserRole } from "@/types";

export type Permission =
  | "dashboard.view"
  | "dealers.view"
  | "dealers.manage"
  | "products.view"
  | "products.manage"
  | "invoices.view"
  | "invoices.create"
  | "invoices.edit"
  | "invoices.delete"
  | "payments.view"
  | "payments.manage"
  | "reports.view"
  | "reports.financial"
  | "settings.view"
  | "settings.manage"
  | "users.manage"
  | "purchases.view"
  | "purchases.manage"
  | "production.view"
  | "production.manage"
  | "inventory.view"
  | "inventory.manage"
  | "quotations.view"
  | "quotations.manage"
  | "challans.view"
  | "challans.manage"
  | "audit.view";

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    "dashboard.view",
    "dealers.view", "dealers.manage",
    "products.view", "products.manage",
    "invoices.view", "invoices.create", "invoices.edit", "invoices.delete",
    "payments.view", "payments.manage",
    "reports.view", "reports.financial",
    "settings.view", "settings.manage",
    "users.manage",
    "purchases.view", "purchases.manage",
    "production.view", "production.manage",
    "inventory.view", "inventory.manage",
    "quotations.view", "quotations.manage",
    "challans.view", "challans.manage",
    "audit.view",
  ],
  accountant: [
    "dashboard.view",
    "dealers.view",
    "products.view",
    "invoices.view", "invoices.create", "invoices.edit",
    "payments.view", "payments.manage",
    "reports.view", "reports.financial",
    "purchases.view",
    "production.view",
    "inventory.view",
    "quotations.view",
    "challans.view",
  ],
  sales: [
    "dashboard.view",
    "dealers.view",
    "products.view",
    "invoices.view", "invoices.create",
    "reports.view",
    "inventory.view",
    "quotations.view", "quotations.manage",
    "challans.view", "challans.manage",
  ],
  production: [
    "dashboard.view",
    "products.view",
    "production.view", "production.manage",
    "inventory.view", "inventory.manage",
    "purchases.view",
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessRoute(role: UserRole, path: string): boolean {
  const routePermissions: Record<string, Permission> = {
    "/dashboard": "dashboard.view",
    "/dashboard/dealers": "dealers.view",
    "/dashboard/products": "products.view",
    "/dashboard/invoices": "invoices.view",
    "/dashboard/payments": "payments.view",
    "/dashboard/reports": "reports.view",
    "/dashboard/settings": "settings.view",
    "/dashboard/purchases": "purchases.view",
    "/dashboard/suppliers": "purchases.view",
    "/dashboard/production": "production.view",
    "/dashboard/inventory": "inventory.view",
    "/dashboard/quotations": "quotations.view",
    "/dashboard/challans": "challans.view",
    "/dashboard/credit-notes": "invoices.view",
    "/dashboard/audit-log": "audit.view",
    "/dashboard/guide": "dashboard.view",
  };

  const segments = path.split("/").filter(Boolean);

  if (segments[1] === "inventory" && segments[2] === "adjustments") {
    return hasPermission(role, "inventory.manage");
  }
  if (segments[1] === "dealers" && segments[2] === "compare") {
    return hasPermission(role, "dealers.manage");
  }

  const basePath = segments.length >= 2 ? `/dashboard/${segments[1]}` : "/dashboard";
  const permission = routePermissions[basePath];
  if (!permission) return true;
  return hasPermission(role, permission);
}

export interface NavItem {
  title: string;
  href: string;
  icon: string;
  permission: Permission;
  badge?: string;
  phase?: number;
}

export const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", permission: "dashboard.view" },
  { title: "Dealers", href: "/dashboard/dealers", icon: "Users", permission: "dealers.view" },
  { title: "Products", href: "/dashboard/products", icon: "Package", permission: "products.view" },
  { title: "Invoices", href: "/dashboard/invoices", icon: "FileText", permission: "invoices.view" },
  { title: "Quotations", href: "/dashboard/quotations", icon: "FileCheck", permission: "quotations.view" },
  { title: "Challans", href: "/dashboard/challans", icon: "TruckIcon", permission: "challans.view" },
  { title: "Credit Notes", href: "/dashboard/credit-notes", icon: "FileMinus", permission: "invoices.view" },
  { title: "Payments", href: "/dashboard/payments", icon: "IndianRupee", permission: "payments.view" },
  { title: "Reports", href: "/dashboard/reports", icon: "BarChart3", permission: "reports.view" },
  { title: "Purchases", href: "/dashboard/purchases", icon: "ShoppingCart", permission: "purchases.view" },
  { title: "Suppliers", href: "/dashboard/suppliers", icon: "Truck", permission: "purchases.view" },
  { title: "Production", href: "/dashboard/production", icon: "Factory", permission: "production.view" },
  { title: "Inventory", href: "/dashboard/inventory", icon: "Warehouse", permission: "inventory.view" },
  { title: "Audit Log", href: "/dashboard/audit-log", icon: "ScrollText", permission: "audit.view" },
  { title: "Settings", href: "/dashboard/settings", icon: "Settings", permission: "settings.view" },
];

export function getNavItemsForRole(role: UserRole): NavItem[] {
  return NAV_ITEMS.filter((item) => hasPermission(role, item.permission));
}
