/** Brand purple — primary actions, nav active accent, PDF header */
export const BRAND_PURPLE = "#4C1D95";
export const BRAND_PURPLE_DARK = "#3B0764";
export const BRAND_PURPLE_LIGHT = "#5B21B6";
export const PDF_BRAND_COLOR = BRAND_PURPLE;

/** Dashboard & report chart palette — professional with clear distinction */
export const CHART_PRIMARY = "#4C1D95";
export const CHART_SECONDARY = "#6366F1";
export const CHART_TERTIARY = "#0891B2";
export const CHART_BAR = CHART_PRIMARY;
export const CHART_BAR_LIGHT = "#A78BFA";
export const CHART_LINE = "#6366F1";
export const CHART_GRID = "#E2E8F0";
export const CHART_AXIS = "#64748B";

/** Multi-series / comparison charts */
export const CHART_COLORS = [CHART_PRIMARY, CHART_SECONDARY, CHART_TERTIARY, "#10B981", "#F59E0B"];

/** Aging bucket colors (current → critical) */
export const AGING_CHART_COLORS = ["#10B981", "#FBBF24", "#F97316", "#EF4444", "#DC2626"];

/** Semantic status colors */
export const STATUS_COLORS = {
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
  info: "#2563EB",
  neutral: "#64748B",
} as const;

export const INVOICE_STATUS_CHART: Record<string, string> = {
  Paid: STATUS_COLORS.success,
  Unpaid: STATUS_COLORS.warning,
  Partial: STATUS_COLORS.info,
  Overdue: STATUS_COLORS.danger,
  Draft: STATUS_COLORS.neutral,
  Void: "#CBD5E1",
  Cancelled: "#CBD5E1",
};

export const chartTooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #E2E8F0",
  borderRadius: "8px",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
};

export const chartAxisStyle = { fontSize: 11, fill: CHART_AXIS };
