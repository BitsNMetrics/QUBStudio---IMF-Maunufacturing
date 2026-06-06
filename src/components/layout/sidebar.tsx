"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Package, FileText, IndianRupee, BarChart3,
  ShoppingCart, Factory, Warehouse, Settings, Truck,
  FileCheck, FileMinus, ScrollText, Truck as TruckIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getNavItemsForRole } from "@/lib/rbac/permissions";
import { useAuthStore } from "@/stores/authStore";
import { useCompanyBranding } from "@/hooks/useCompanyBranding";
import { CompanyBrandMark } from "@/components/shared/company-brand-mark";
import { Badge } from "@/components/ui/badge";
import { POWERED_BY } from "@/lib/branding";
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Package, FileText, IndianRupee, BarChart3,
  ShoppingCart, Factory, Warehouse, Settings, Truck,
  FileCheck, FileMinus, ScrollText, TruckIcon,
};

interface SidebarProps {
  mobile?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

export function Sidebar({ mobile, expanded: controlledExpanded, onExpandedChange }: SidebarProps) {
  const pathname = usePathname();
  const session = useAuthStore((s) => s.session);
  const navItems = session ? getNavItemsForRole(session.role) : [];
  const { name, tagline, logoBase64, shortName } = useCompanyBranding();  const [internalExpanded, setInternalExpanded] = useState(false);

  const expanded = mobile ? true : (controlledExpanded ?? internalExpanded);

  const setExpanded = (value: boolean) => {
    onExpandedChange?.(value);
    if (controlledExpanded === undefined) setInternalExpanded(value);
  };

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col border-r bg-card transition-[width] duration-300 ease-in-out",
        mobile ? "w-full relative" : "hidden lg:flex",
        !mobile && (expanded ? "w-60" : "w-16")
      )}
      onMouseEnter={() => !mobile && setExpanded(true)}
      onMouseLeave={() => !mobile && setExpanded(false)}
    >
      <div className={cn("flex h-14 shrink-0 items-center border-b px-3", expanded ? "gap-3" : "justify-center")}>
        {expanded ? (
          <CompanyBrandMark
            name={shortName}
            tagline={tagline}
            logoBase64={logoBase64}
            size="sm"
            showTagline
            className="min-w-0 flex-1"
          />
        ) : (
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground overflow-hidden"
            title={name}
          >
            {logoBase64 ? (
              <img src={logoBase64} alt="" className="h-full w-full object-contain bg-white p-0.5" />
            ) : (
              <span className="text-xs font-bold">{name.charAt(0)}</span>
            )}
          </div>
        )}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden p-2">
        {navItems.map((item) => {
          const Icon = iconMap[item.icon] || LayoutDashboard;
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "border-l-[3px] border-primary bg-accent text-primary"
                  : "text-slate-700 hover:bg-muted hover:text-foreground",
                !expanded && "justify-center px-2"
              )}
              title={!expanded ? item.title : undefined}
            >
              <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-slate-600")} />
              {expanded && (
                <>
                  <span className="flex-1 truncate">{item.title}</span>
                  {item.badge && (
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">{item.badge}</Badge>
                  )}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {expanded && !mobile && (
        <div className="shrink-0 border-t px-4 py-3">
          <p className="text-xs text-slate-500">{POWERED_BY}</p>
        </div>
      )}
    </aside>
  );
}
