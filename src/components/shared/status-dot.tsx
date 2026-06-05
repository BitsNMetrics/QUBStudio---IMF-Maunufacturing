import { cn } from "@/lib/utils";

type StatusDotVariant = "success" | "warning" | "critical" | "neutral";

const dotColors: Record<StatusDotVariant, string> = {
  success: "bg-green-500",
  warning: "bg-amber-500",
  critical: "bg-red-500",
  neutral: "bg-slate-400",
};

const bgColors: Record<StatusDotVariant, string> = {
  success: "bg-green-50 border-green-100",
  warning: "bg-amber-50 border-amber-100",
  critical: "bg-red-50 border-red-100",
  neutral: "bg-slate-50 border-border",
};

interface StatusDotProps {
  variant?: StatusDotVariant;
  className?: string;
}

export function StatusDot({ variant = "neutral", className }: StatusDotProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded border",
        bgColors[variant],
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dotColors[variant])} />
    </span>
  );
}

export function statusToDotVariant(status: string): StatusDotVariant {
  switch (status) {
    case "paid":
    case "active":
    case "received":
    case "completed":
      return "success";
    case "partial":
    case "sent":
    case "pending":
    case "draft":
      return "warning";
    case "overdue":
    case "critical":
    case "void":
    case "cancelled":
      return "critical";
    default:
      return "neutral";
  }
}
