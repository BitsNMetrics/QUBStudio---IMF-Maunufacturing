import { cn } from "@/lib/utils";

export type ValuePillVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "purple"
  | "indigo"
  | "teal"
  | "orange";

const pillStyles: Record<ValuePillVariant, string> = {
  success: "bg-green-100 text-green-800 border-green-200",
  warning: "bg-amber-100 text-amber-800 border-amber-200",
  danger: "bg-red-100 text-red-800 border-red-200",
  info: "bg-blue-100 text-blue-800 border-blue-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  purple: "bg-violet-100 text-violet-800 border-violet-200",
  indigo: "bg-indigo-100 text-indigo-800 border-indigo-200",
  teal: "bg-teal-100 text-teal-800 border-teal-200",
  orange: "bg-orange-100 text-orange-800 border-orange-200",
};

interface ValuePillProps {
  children: React.ReactNode;
  variant?: ValuePillVariant;
  className?: string;
}

export function ValuePill({ children, variant = "neutral", className }: ValuePillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
        pillStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

const CATEGORY_VARIANTS: ValuePillVariant[] = ["indigo", "teal", "purple", "info", "orange", "teal"];

export function getCategoryVariant(value: string): ValuePillVariant {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = value.charCodeAt(i) + ((hash << 5) - hash);
  return CATEGORY_VARIANTS[Math.abs(hash) % CATEGORY_VARIANTS.length];
}

export function CategoryPill({ value, className }: { value: string; className?: string }) {
  return <ValuePill variant={getCategoryVariant(value)} className={className}>{value}</ValuePill>;
}

const PAYMENT_MODE_VARIANT: Record<string, ValuePillVariant> = {
  cash: "warning",
  cheque: "neutral",
  neft: "info",
  upi: "purple",
};

export function PaymentModePill({ mode }: { mode: string }) {
  const variant = PAYMENT_MODE_VARIANT[mode.toLowerCase()] || "neutral";
  return <ValuePill variant={variant} className="uppercase">{mode}</ValuePill>;
}

export function ActiveStatusPill({ active }: { active: boolean }) {
  return (
    <ValuePill variant={active ? "success" : "neutral"}>
      {active ? "Active" : "Inactive"}
    </ValuePill>
  );
}

export function StockStatusPill({ qty, threshold }: { qty: number; threshold: number }) {
  if (qty === 0) return <ValuePill variant="danger">Out of Stock</ValuePill>;
  if (qty <= threshold) return <ValuePill variant="warning">Low Stock</ValuePill>;
  return <ValuePill variant="success">In Stock</ValuePill>;
}

const MOVEMENT_VARIANT: Record<string, ValuePillVariant> = {
  in: "success",
  out: "danger",
  sale: "info",
  production: "purple",
  adjustment: "warning",
};

export function MovementTypePill({ type }: { type: string }) {
  const variant = MOVEMENT_VARIANT[type.toLowerCase()] || "neutral";
  return <ValuePill variant={variant} className="capitalize">{type}</ValuePill>;
}

export function PurchaseStatusPill({ status }: { status: string }) {
  const variant = status === "received" ? "success" : status === "pending" ? "warning" : "neutral";
  return <ValuePill variant={variant} className="capitalize">{status}</ValuePill>;
}

const AGING_BUCKET_VARIANT: Record<string, ValuePillVariant> = {
  current: "success",
  "1-30": "info",
  "31-60": "warning",
  "61-90": "orange",
  "90+": "danger",
};

export function AgingBucketPill({ bucket, label }: { bucket: string; label?: string }) {
  const variant = AGING_BUCKET_VARIANT[bucket] || "neutral";
  return <ValuePill variant={variant}>{label || bucket}</ValuePill>;
}
