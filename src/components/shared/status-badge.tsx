import { ValuePill, type ValuePillVariant } from "@/components/shared/value-pill";
import type { InvoiceStatus } from "@/types";

const statusConfig: Record<InvoiceStatus, { label: string; variant: ValuePillVariant }> = {
  draft: { label: "Draft", variant: "neutral" },
  sent: { label: "Unpaid", variant: "warning" },
  partial: { label: "Partial", variant: "info" },
  paid: { label: "Paid", variant: "success" },
  overdue: { label: "Overdue", variant: "danger" },
  void: { label: "Void", variant: "neutral" },
  cancelled: { label: "Cancelled", variant: "neutral" },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus; showDot?: boolean }) {
  const config = statusConfig[status];
  return <ValuePill variant={config.variant}>{config.label}</ValuePill>;
}
