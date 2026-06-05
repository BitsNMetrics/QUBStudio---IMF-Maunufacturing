"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  dealers: "Dealers",
  products: "Products",
  invoices: "Invoices",
  payments: "Payments",
  reports: "Reports",
  settings: "Settings",
  purchases: "Purchases",
  production: "Production",
  inventory: "Inventory",
  suppliers: "Suppliers",
  new: "New",
  edit: "Edit",
  compare: "Compare",
  adjustments: "Adjustments",
};

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length <= 1) return null;

  const crumbs = segments.map((seg, i) => {
    const href = "/" + segments.slice(0, i + 1).join("/");
    const isLast = i === segments.length - 1;
    const label = LABELS[seg] || (seg.length > 20 ? seg.slice(0, 12) + "…" : seg);
    return { href, label, isLast };
  });

  return (
    <nav className="page-strip flex items-center gap-1 text-[11px] text-muted-foreground mb-3 py-1.5">
      <Link href="/dashboard" className="hover:text-foreground flex items-center">
        <Home className="h-3 w-3" />
      </Link>
      {crumbs.slice(1).map((crumb) => (
        <span key={crumb.href} className="flex items-center gap-1">
          <ChevronRight className="h-3 w-3" />
          {crumb.isLast ? (
            <span className="text-foreground font-medium">{crumb.label}</span>
          ) : (
            <Link href={crumb.href} className="hover:text-foreground">{crumb.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
