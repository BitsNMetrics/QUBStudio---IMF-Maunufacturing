import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: { value: string; positive?: boolean };
  valueClassName?: string;
  className?: string;
  onClick?: () => void;
}

export function StatCard({ title, value, icon: Icon, trend, valueClassName, className, onClick }: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-card px-3 py-2.5 shadow-sm h-full",
        onClick && "cursor-pointer hover:border-primary/30 transition-colors",
        className
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-2.5">
        <div className="rounded-md bg-muted p-1.5 text-muted-foreground shrink-0 mt-0.5">
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground truncate">{title}</p>
          <p className={cn("text-base font-semibold truncate leading-tight mt-0.5", valueClassName)}>{value}</p>
          {trend && (
            <p className={cn("text-[10px] flex items-center gap-0.5 mt-0.5", trend.positive ? "text-green-600" : "text-red-600")}>
              {trend.positive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
              {trend.value}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
