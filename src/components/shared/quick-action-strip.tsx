import Link from "next/link";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface QuickActionItem {
  label: string;
  href: string;
  icon: LucideIcon;
  colorClass: string;
}

interface QuickActionStripProps {
  actions: QuickActionItem[];
  className?: string;
}

export function QuickActionStrip({ actions, className }: QuickActionStripProps) {
  if (actions.length === 0) return null;

  return (
    <div className={cn("page-strip mb-3 flex flex-wrap items-center gap-2 py-2.5", className)}>
      <span className="text-xs font-semibold text-slate-600 mr-1 shrink-0">Quick Actions</span>
      {actions.map((action) => (
        <Link key={action.href} href={action.href}>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:opacity-90 cursor-pointer",
              action.colorClass
            )}
          >
            <action.icon className="h-3.5 w-3.5" />
            {action.label}
          </span>
        </Link>
      ))}
    </div>
  );
}
