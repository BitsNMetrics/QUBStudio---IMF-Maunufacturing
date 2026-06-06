"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  format, parseISO, isWithinInterval, eachMonthOfInterval, endOfDay, startOfDay,
} from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
} from "recharts";
import {
  TrendingUp, AlertTriangle, Users, IndianRupee, Plus, ArrowRight,
  Package, Clock, Percent, Settings2, UserPlus, BarChart3, Warehouse,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { QuickActionStrip } from "@/components/shared/quick-action-strip";
import { StatCard } from "@/components/shared/stat-card";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import {
  DateRangePicker, getDateRangeFromPreset, type DateRangePreset,
} from "@/components/shared/date-range-picker";
import { getDealers, getInvoices, getPayments, getProducts } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { buildAgingReport } from "@/lib/services/agingService";
import { isBillableInvoice } from "@/lib/services/invoiceService";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { useCompanyBranding } from "@/hooks/useCompanyBranding";
import { useAuthStore } from "@/stores/authStore";
import { getItem, setItem } from "@/lib/storage";
import type { UserRole } from "@/types";

import {
  CHART_PRIMARY, CHART_SECONDARY, CHART_GRID,
  chartTooltipStyle, chartAxisStyle, INVOICE_STATUS_CHART, AGING_CHART_COLORS,
} from "@/lib/theme";
const WIDGET_STORAGE_KEY = "dashboard_widgets";

type WidgetId =
  | "kpi_sales" | "kpi_outstanding" | "kpi_collection" | "kpi_dealers"
  | "kpi_overdue" | "kpi_low_stock" | "aging_chart" | "sales_chart"
  | "collections_chart" | "status_chart" | "top_dealers"
  | "recent_invoices" | "overdue_alerts" | "quick_actions";

const ALL_WIDGETS: { id: WidgetId; label: string; financial?: boolean }[] = [
  { id: "kpi_sales", label: "Sales MTD" },
  { id: "kpi_outstanding", label: "Outstanding", financial: true },
  { id: "kpi_collection", label: "Collection Efficiency", financial: true },
  { id: "kpi_dealers", label: "Active Dealers" },
  { id: "kpi_overdue", label: "Overdue Count", financial: true },
  { id: "kpi_low_stock", label: "Low Stock Count" },
  { id: "aging_chart", label: "Aging Summary", financial: true },
  { id: "sales_chart", label: "Sales Chart" },
  { id: "collections_chart", label: "Collections Chart", financial: true },
  { id: "status_chart", label: "Invoice Status" },
  { id: "top_dealers", label: "Top Dealers" },
  { id: "recent_invoices", label: "Recent Invoices" },
  { id: "overdue_alerts", label: "Overdue Alerts", financial: true },
  { id: "quick_actions", label: "Quick Actions" },
];

const SALES_DEFAULT_HIDDEN: WidgetId[] = [
  "kpi_outstanding", "kpi_collection", "kpi_overdue",
  "aging_chart", "collections_chart", "overdue_alerts",
];

function getDefaultWidgets(role?: UserRole): Record<WidgetId, boolean> {
  const defaults = Object.fromEntries(ALL_WIDGETS.map((w) => [w.id, true])) as Record<WidgetId, boolean>;
  if (role === "sales") {
    SALES_DEFAULT_HIDDEN.forEach((id) => { defaults[id] = false; });
  }
  return defaults;
}

function loadWidgets(role?: UserRole): Record<WidgetId, boolean> {
  const stored = getItem<Record<WidgetId, boolean>>(WIDGET_STORAGE_KEY);
  const defaults = getDefaultWidgets(role);
  if (!stored) return defaults;
  return { ...defaults, ...stored };
}

interface QuickAction {
  label: string;
  href: string;
  icon: typeof Plus;
  permission?: string;
  colorClass: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  { label: "New Invoice", href: "/dashboard/invoices/new", icon: Plus, permission: "invoices.create", colorClass: "bg-violet-100 text-violet-800 border-violet-200" },
  { label: "Record Payment", href: "/dashboard/payments/new", icon: IndianRupee, permission: "payments.manage", colorClass: "bg-green-100 text-green-800 border-green-200" },
  { label: "Add Dealer", href: "/dashboard/dealers/new", icon: UserPlus, permission: "dealers.manage", colorClass: "bg-blue-100 text-blue-800 border-blue-200" },
  { label: "View Reports", href: "/dashboard/reports", icon: BarChart3, permission: "reports.view", colorClass: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  { label: "Low Stock", href: "/dashboard/inventory", icon: Warehouse, permission: "inventory.view", colorClass: "bg-amber-100 text-amber-800 border-amber-200" },
  { label: "Overdue Invoices", href: "/dashboard/invoices?status=overdue", icon: AlertTriangle, permission: "invoices.view", colorClass: "bg-red-100 text-red-800 border-red-200" },
];

export default function DashboardPage() {
  const { can, role } = usePermission();
  const { tick, refresh } = useDataRefresh();
  const session = useAuthStore((s) => s.session);
  const { shortName } = useCompanyBranding();
  const [preset, setPreset] = useState<DateRangePreset>("this_quarter");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [widgets, setWidgets] = useState<Record<WidgetId, boolean>>(() => loadWidgets(role));

  useEffect(() => {
    setWidgets(loadWidgets(role));
  }, [role]);

  const saveWidgets = useCallback((next: Record<WidgetId, boolean>) => {
    setWidgets(next);
    setItem(WIDGET_STORAGE_KEY, next);
  }, []);

  const toggleWidget = (id: WidgetId) => {
    saveWidgets({ ...widgets, [id]: !widgets[id] });
  };

  const dateRange = useMemo(
    () => getDateRangeFromPreset(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  const interval = useMemo(
    () => ({ start: startOfDay(dateRange.from), end: endOfDay(dateRange.to) }),
    [dateRange]
  );

  const { stats, agingSummary, chartData, recentInvoices, overdueInvoices } = useMemo(() => {
    void tick;
    const allInvoices = getInvoices();
    const allDealers = getDealers();
    const allPayments = getPayments();
    const allProducts = getProducts();

    const activeInvoices = allInvoices.filter((i) => isBillableInvoice(i.status));
    const inRangeInvoices = activeInvoices.filter((i) =>
      isWithinInterval(parseISO(i.invoiceDate), interval)
    );
    const inRangePayments = allPayments.filter((p) =>
      isWithinInterval(parseISO(p.paymentDate), interval)
    );

    const salesTotal = inRangeInvoices.reduce((s, i) => s + i.grandTotal, 0);
    const collectionsTotal = inRangePayments.reduce((s, p) => s + p.amount, 0);
    const outstanding = inRangeInvoices.reduce((s, i) => s + getOutstandingAmount(i), 0);
    const collectionEfficiency = salesTotal > 0 ? (collectionsTotal / salesTotal) * 100 : 0;

    const overdueInRange = inRangeInvoices.filter((i) => i.status === "overdue");
    const activeDealerIds = new Set(inRangeInvoices.map((i) => i.dealerId));
    const activeDealers = allDealers.filter((d) => d.isActive && activeDealerIds.has(d.id)).length;
    const lowStockCount = allProducts.filter((p) => p.isActive && p.stockQty <= p.lowStockThreshold).length;

    const { summary: aging } = buildAgingReport(activeInvoices);

    const months = eachMonthOfInterval(interval);
    const monthlyData = months.map((month) => {
      const label = format(month, "MMM yy");
      const monthInvoices = activeInvoices.filter((inv) => {
        const d = parseISO(inv.invoiceDate);
        return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
      });
      const monthPayments = allPayments.filter((p) => {
        const d = parseISO(p.paymentDate);
        return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
      });
      return {
        month: label,
        sales: monthInvoices.reduce((s, i) => s + i.grandTotal, 0),
        collections: monthPayments.reduce((s, p) => s + p.amount, 0),
      };
    });

    const statusCounts = { paid: 0, partial: 0, sent: 0, overdue: 0 };
    inRangeInvoices.forEach((i) => {
      if (i.status in statusCounts) statusCounts[i.status as keyof typeof statusCounts]++;
    });
    const statusData = [
      { name: "Paid", value: statusCounts.paid },
      { name: "Partial", value: statusCounts.partial },
      { name: "Unpaid", value: statusCounts.sent },
      { name: "Overdue", value: statusCounts.overdue },
    ].filter((d) => d.value > 0);

    const dealerMap = new Map<string, number>();
    inRangeInvoices.forEach((i) => {
      dealerMap.set(i.dealerName, (dealerMap.get(i.dealerName) || 0) + i.grandTotal);
    });
    const topDealers = Array.from(dealerMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, total]) => ({
        name: name.length > 20 ? name.slice(0, 20) + "…" : name,
        total,
      }));

    const recent = [...activeInvoices]
      .sort((a, b) => parseISO(b.invoiceDate).getTime() - parseISO(a.invoiceDate).getTime())
      .slice(0, 8);

    const overdue = activeInvoices
      .filter((i) => i.status === "overdue")
      .sort((a, b) => parseISO(b.dueDate).getTime() - parseISO(a.dueDate).getTime())
      .slice(0, 5);

    return {
      stats: {
        salesTotal,
        outstanding,
        collectionEfficiency,
        activeDealers,
        overdueCount: overdueInRange.length,
        overdueAmount: overdueInRange.reduce((s, i) => s + getOutstandingAmount(i), 0),
        lowStockCount,
      },
      agingSummary: aging,
      chartData: { monthlyData, statusData, topDealers },
      recentInvoices: recent,
      overdueInvoices: overdue,
    };
  }, [tick, interval]);

  const visible = (id: WidgetId) => widgets[id] !== false;
  const filteredActions = QUICK_ACTIONS.filter(
    (a) => !a.permission || can(a.permission as Parameters<typeof can>[0])
  );

  const agingChartData = agingSummary
    .filter((b) => b.bucket !== "current" || b.amount > 0)
    .map((b) => ({ name: b.label.replace(" Days", "d").replace("Current (Not Due)", "Current"), amount: b.amount, count: b.count }));

  return (
    <div>
      <PageToolbar
        title="Dashboard"
        description={session ? `Welcome back, ${session.name}` : `360° business visibility for ${shortName}`}
        onRefresh={refresh}
        dateRange={
          <DateRangePicker
            preset={preset}
            onPresetChange={setPreset}
            customFrom={customFrom}
            customTo={customTo}
            onCustomFromChange={setCustomFrom}
            onCustomToChange={setCustomTo}
          />
        }
        actions={
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><Settings2 className="h-4 w-4" /> Widgets</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Dashboard Widgets</DialogTitle></DialogHeader>
              <div className="grid gap-2 py-2">
                {ALL_WIDGETS.map((w) => (
                  <label key={w.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={widgets[w.id] !== false}
                      onChange={() => toggleWidget(w.id)}
                    />
                    {w.label}
                    {w.financial && role === "sales" && (
                      <Badge variant="outline" className="text-xs">Financial</Badge>
                    )}
                  </label>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        }
        primaryAction={
          can("invoices.create") ? (
            <Link href="/dashboard/invoices/new">
              <Button variant="toolbarPrimary"><Plus className="h-3 w-3" /> New Invoice</Button>
            </Link>
          ) : undefined
        }
        meta={<>Showing data for <span className="font-medium text-foreground">{dateRange.label}</span></>}
      />

      {visible("quick_actions") && filteredActions.length > 0 && (
        <QuickActionStrip actions={filteredActions} />
      )}

      <div className="grid gap-2.5 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {visible("kpi_sales") && (
          <StatCard title="Sales" value={formatCurrency(stats.salesTotal)} icon={TrendingUp} />
        )}
        {visible("kpi_outstanding") && can("reports.financial") && (
          <StatCard title="Outstanding" value={formatCurrency(stats.outstanding)} icon={IndianRupee} />
        )}
        {visible("kpi_collection") && can("reports.financial") && (
          <StatCard
            title="Collection Efficiency"
            value={`${stats.collectionEfficiency.toFixed(1)}%`}
            icon={Percent}
            trend={stats.collectionEfficiency >= 80 ? { value: "Healthy", positive: true } : { value: "Below target", positive: false }}
          />
        )}
        {visible("kpi_dealers") && (
          <StatCard title="Active Dealers" value={String(stats.activeDealers)} icon={Users} />
        )}
        {visible("kpi_overdue") && can("reports.financial") && (
          <StatCard title="Overdue" value={String(stats.overdueCount)} icon={Clock} />
        )}
        {visible("kpi_low_stock") && can("inventory.view") && (
          <StatCard title="Low Stock" value={String(stats.lowStockCount)} icon={Package} />
        )}
      </div>

      {visible("overdue_alerts") && can("reports.financial") && stats.overdueCount > 0 && (
        <div className="mt-2.5 page-strip flex items-center gap-3 border-destructive/30 bg-destructive/5">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
          <p className="flex-1 text-xs text-destructive">
            {stats.overdueCount} overdue — {formatCurrency(stats.overdueAmount)} pending
          </p>
          <Link href="/dashboard/invoices?status=overdue">
            <Button variant="destructive" size="sm" className="h-7">View All</Button>
          </Link>
        </div>
      )}

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {visible("aging_chart") && can("reports.financial") && (
          <Card className="lg:col-span-3 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between py-2.5 px-4">
              <CardTitle className="text-xs font-semibold">Aging Summary</CardTitle>
              <Link href="/dashboard/reports?tab=aging">
                <Button variant="ghost" size="sm" className="h-7 text-[11px]">Full report <ArrowRight className="ml-1 h-3 w-3" /></Button>
              </Link>
            </CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={agingChartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={chartAxisStyle} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={chartAxisStyle} axisLine={false} tickLine={false} width={48} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(v, name) => [name === "amount" ? formatCurrency(Number(v)) : v, name === "amount" ? "Amount" : "Count"]} />
                  <Bar dataKey="amount" fill={CHART_PRIMARY} radius={[3, 3, 0, 0]} maxBarSize={48}>
                    {agingChartData.map((_, i) => (
                      <Cell key={i} fill={AGING_CHART_COLORS[i % AGING_CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {visible("sales_chart") && (
          <Card className="shadow-sm">
            <CardHeader className="py-2.5 px-4"><CardTitle className="text-xs font-semibold">Sales Trend</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData.monthlyData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={chartAxisStyle} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={chartAxisStyle} axisLine={false} tickLine={false} width={48} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatCurrency(Number(v))} />
                  <Bar dataKey="sales" fill={CHART_PRIMARY} radius={[3, 3, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {visible("collections_chart") && can("reports.financial") && (
          <Card className="shadow-sm">
            <CardHeader className="py-2.5 px-4"><CardTitle className="text-xs font-semibold">Payment Collections</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData.monthlyData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={chartAxisStyle} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={chartAxisStyle} axisLine={false} tickLine={false} width={48} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatCurrency(Number(v))} />
                  <Line type="monotone" dataKey="collections" stroke={CHART_SECONDARY} strokeWidth={2} dot={{ r: 3, fill: CHART_SECONDARY }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {visible("status_chart") && (
          <Card className="shadow-sm">
            <CardHeader className="py-2.5 px-4"><CardTitle className="text-xs font-semibold">Invoice Status</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              {chartData.statusData.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">No invoices in selected period</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={chartData.statusData}
                      cx="50%" cy="50%"
                      innerRadius={50} outerRadius={72}
                      dataKey="value"
                      paddingAngle={2}
                      stroke="none"
                    >
                      {chartData.statusData.map((entry) => (
                        <Cell key={entry.name} fill={INVOICE_STATUS_CHART[entry.name] || CHART_PRIMARY} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={chartTooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}

        {visible("top_dealers") && (
          <Card className="shadow-sm">
            <CardHeader className="py-2.5 px-4"><CardTitle className="text-xs font-semibold">Top Dealers by Revenue</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              {chartData.topDealers.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">No dealer sales in selected period</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData.topDealers} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={chartAxisStyle} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={90} tick={chartAxisStyle} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatCurrency(Number(v))} />
                    <Bar dataKey="total" fill={CHART_PRIMARY} radius={[0, 3, 3, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {visible("recent_invoices") && (
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between py-2.5 px-4">
              <CardTitle className="text-xs font-semibold">Recent Invoices</CardTitle>
              <Link href="/dashboard/invoices">
                <Button variant="ghost" size="sm" className="h-7 text-[11px]">View all <ArrowRight className="ml-1 h-3 w-3" /></Button>
              </Link>
            </CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              <div className="space-y-1.5">
                {recentInvoices.map((inv) => (
                  <Link
                    key={inv.id}
                    href={`/dashboard/invoices/${inv.id}`}
                    className="flex items-center justify-between rounded-md border bg-background px-2.5 py-2 transition-colors hover:bg-muted/50"
                  >
                    <div>
                      <p className="font-medium text-xs">{inv.invoiceNumber}</p>
                      <p className="text-[10px] text-muted-foreground">{inv.dealerName} · {format(parseISO(inv.invoiceDate), "dd MMM yyyy")}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-xs">{formatCurrency(inv.grandTotal)}</p>
                      <InvoiceStatusBadge status={inv.status} showDot={false} />
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {visible("overdue_alerts") && can("reports.financial") && (
          <Card className="shadow-sm">
            <CardHeader className="py-2.5 px-4"><CardTitle className="text-xs font-semibold">Overdue Alerts</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              {overdueInvoices.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">No overdue invoices</p>
              ) : (
                <div className="space-y-1.5">
                  {overdueInvoices.map((inv) => (
                    <Link
                      key={inv.id}
                      href={`/dashboard/invoices/${inv.id}`}
                      className="flex items-center justify-between rounded-md border border-destructive/20 bg-destructive/5 px-2.5 py-2"
                    >
                      <div>
                        <p className="font-medium text-xs">{inv.dealerName}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {inv.invoiceNumber} · Due {format(parseISO(inv.dueDate), "dd MMM yyyy")}
                        </p>
                      </div>
                      <p className="text-xs font-semibold text-destructive">{formatCurrency(getOutstandingAmount(inv))}</p>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
