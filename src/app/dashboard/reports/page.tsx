"use client";

import { useState, useMemo, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  format, parseISO, isWithinInterval, startOfMonth, endOfMonth,
  startOfYear, endOfYear, endOfDay, startOfDay,
} from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
} from "recharts";
import { FileSpreadsheet, FileText, X } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { AccessDenied } from "@/components/shared/access-denied";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import {
  DateRangePicker, getDateRangeFromPreset, type DateRangePreset,
} from "@/components/shared/date-range-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PaymentModePill, AgingBucketPill, CategoryPill } from "@/components/shared/value-pill";
import {
  getDealers, getInvoices, getPayments, getDealerById, getProducts, getPurchases,
} from "@/lib/repositories";
import { isBillableInvoice } from "@/lib/services/invoiceService";
import { buildDealerLedger, getDealerOutstanding } from "@/lib/services/ledgerService";
import { buildAgingReport, type AgingEntry } from "@/lib/services/agingService";
import { formatCurrency } from "@/lib/utils";
import {
  exportInvoicesToExcel, exportPaymentsToExcel, exportLedgerToExcel,
  exportGstr1Summary, exportHsnSummary, exportPurchaseRegister,
} from "@/lib/services/exportService";
import { downloadStatementPDF } from "@/lib/services/reportPdfService";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import type { Invoice, Payment } from "@/types";

import { CHART_PRIMARY, CHART_LINE, CHART_COLORS } from "@/lib/theme";

const COLORS = CHART_COLORS;
const MAX_COMPARE = 4;

type ReportTab = "sales" | "collections" | "aging" | "statement" | "comparison" | "products" | "compliance";

const TAB_CONFIG: { id: ReportTab; label: string; financial?: boolean }[] = [
  { id: "sales", label: "Sales" },
  { id: "collections", label: "Collections", financial: true },
  { id: "aging", label: "Outstanding / Aging", financial: true },
  { id: "statement", label: "Dealer Statement", financial: true },
  { id: "comparison", label: "Dealer Comparison" },
  { id: "products", label: "Product Analytics" },
  { id: "compliance", label: "GST & Purchases", financial: true },
];

function getVisibleTabs(canFinancial: boolean, role?: string): ReportTab[] {
  if (role === "sales") return ["sales", "products"];
  return TAB_CONFIG
    .filter((t) => !t.financial || canFinancial)
    .map((t) => t.id);
}

export default function ReportsPage() {
  const { can, role } = usePermission();
  const { refresh, tick } = useDataRefresh();
  const searchParams = useSearchParams();
  const router = useRouter();

  const canFinancial = can("reports.financial");
  const visibleTabs = getVisibleTabs(canFinancial, role);
  const defaultTab = visibleTabs.includes(searchParams.get("tab") as ReportTab)
    ? (searchParams.get("tab") as ReportTab)
    : visibleTabs[0];

  const [activeTab, setActiveTab] = useState<ReportTab>(defaultTab);
  const [preset, setPreset] = useState<DateRangePreset>("ytd");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [selectedDealer, setSelectedDealer] = useState(searchParams.get("dealer") || "");
  const [statementPeriod, setStatementPeriod] = useState<"month" | "year" | "all">("year");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [salesSearch, setSalesSearch] = useState("");

  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) setActiveTab(visibleTabs[0]);
  }, [visibleTabs, activeTab]);

  const dateRange = useMemo(
    () => getDateRangeFromPreset(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );
  const interval = useMemo(
    () => ({ start: startOfDay(dateRange.from), end: endOfDay(dateRange.to) }),
    [dateRange]
  );

  const data = useMemo(() => {
    void tick;
    const dealers = getDealers();
    const invoices = getInvoices();
    const payments = getPayments();
    const products = getProducts();

    const activeInvoices = invoices.filter((i) => isBillableInvoice(i.status));
    const filteredInvoices = activeInvoices.filter((i) =>
      isWithinInterval(parseISO(i.invoiceDate), interval)
    );
    const filteredPayments = payments.filter((p) =>
      isWithinInterval(parseISO(p.paymentDate), interval)
    );

    const salesTotal = filteredInvoices.reduce((s, i) => s + i.grandTotal, 0);
    const collectionsTotal = filteredPayments.reduce((s, p) => s + p.amount, 0);

    const { entries: agingEntries, summary: agingSummary } = buildAgingReport(activeInvoices);

    const outstandingByDealer = dealers
      .map((d) => ({ dealer: d, outstanding: getDealerOutstanding(d, invoices, payments) }))
      .filter((d) => d.outstanding > 0)
      .sort((a, b) => b.outstanding - a.outstanding);

    const productSales = new Map<string, { revenue: number; qty: number; category: string }>();
    filteredInvoices.forEach((inv) => {
      inv.lineItems.forEach((item) => {
        const existing = productSales.get(item.productName) || { revenue: 0, qty: 0, category: "" };
        const product = products.find((p) => p.id === item.productId);
        productSales.set(item.productName, {
          revenue: existing.revenue + item.total,
          qty: existing.qty + item.quantity,
          category: product?.category || existing.category,
        });
      });
    });
    const productList = Array.from(productSales.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.revenue - a.revenue);

    const categorySales = new Map<string, number>();
    productList.forEach((p) => {
      categorySales.set(p.category, (categorySales.get(p.category) || 0) + p.revenue);
    });
    const categoryData = Array.from(categorySales.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const dailySales = new Map<string, number>();
    filteredInvoices.forEach((inv) => {
      const day = inv.invoiceDate;
      dailySales.set(day, (dailySales.get(day) || 0) + inv.grandTotal);
    });
    const salesTrend = Array.from(dailySales.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([date, amount]) => ({ date: format(parseISO(date), "dd MMM"), amount }));

    const paymentModeMap = new Map<string, number>();
    filteredPayments.forEach((p) => {
      paymentModeMap.set(p.mode, (paymentModeMap.get(p.mode) || 0) + p.amount);
    });
    const paymentModes = Array.from(paymentModeMap.entries())
      .map(([mode, amount]) => ({ name: mode.toUpperCase(), amount }));

    return {
      dealers, invoices, payments, products,
      filteredInvoices, filteredPayments,
      salesTotal, collectionsTotal,
      agingEntries, agingSummary,
      outstandingByDealer, productList, categoryData,
      salesTrend, paymentModes,
    };
  }, [tick, interval]);

  const dealer = selectedDealer ? getDealerById(selectedDealer) : undefined;

  const statementRange = useMemo(() => {
    const now = new Date();
    if (statementPeriod === "month") return { start: startOfMonth(now), end: endOfMonth(now), label: format(now, "MMMM yyyy") };
    if (statementPeriod === "year") return { start: startOfYear(now), end: endOfYear(now), label: format(now, "yyyy") };
    return { start: new Date(2020, 0, 1), end: now, label: "All Time" };
  }, [statementPeriod]);

  const statementLedger = useMemo(() => {
    if (!dealer) return [];
    const full = buildDealerLedger(dealer, data.invoices, data.payments);
    return full.filter((e) => isWithinInterval(parseISO(e.date), { start: statementRange.start, end: statementRange.end }));
  }, [dealer, data.invoices, data.payments, statementRange]);

  const compareStats = useMemo(() => {
    return compareIds.map((id) => {
      const d = data.dealers.find((dealer) => dealer.id === id);
      if (!d) return null;
      const dealerInvoices = data.filteredInvoices.filter((i) => i.dealerId === id);
      const dealerPayments = data.filteredPayments.filter((p) => p.dealerId === id);
      return {
        dealer: d,
        outstanding: getDealerOutstanding(d, data.invoices, data.payments),
        sales: dealerInvoices.reduce((s, i) => s + i.grandTotal, 0),
        collections: dealerPayments.reduce((s, p) => s + p.amount, 0),
        invoiceCount: dealerInvoices.length,
      };
    }).filter(Boolean) as {
      dealer: ReturnType<typeof getDealers>[number];
      outstanding: number;
      sales: number;
      collections: number;
      invoiceCount: number;
    }[];
  }, [compareIds, data]);

  const filteredSalesInvoices = useMemo(() => {
    if (!salesSearch) return data.filteredInvoices;
    const q = salesSearch.toLowerCase();
    return data.filteredInvoices.filter(
      (i) => i.invoiceNumber.toLowerCase().includes(q) || i.dealerName.toLowerCase().includes(q)
    );
  }, [data.filteredInvoices, salesSearch]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab as ReportTab);
    router.replace(`/dashboard/reports?tab=${tab}`, { scroll: false });
  };

  const handleExportSales = () => {
    exportInvoicesToExcel(data.filteredInvoices, `sales_${dateRange.label.replace(/\s+/g, "_")}`);
    toast.success("Sales report exported");
  };

  const handleExportPayments = () => {
    exportPaymentsToExcel(data.filteredPayments, `collections_${dateRange.label.replace(/\s+/g, "_")}`);
    toast.success("Collections report exported");
  };

  const handleExportStatementExcel = () => {
    if (!dealer) { toast.error("Select a dealer"); return; }
    exportLedgerToExcel(statementLedger, dealer.name);
    toast.success("Statement exported to Excel");
  };

  const handleExportStatementPdf = () => {
    if (!dealer) { toast.error("Select a dealer"); return; }
    const balance = getDealerOutstanding(dealer, data.invoices, data.payments);
    void downloadStatementPDF(dealer, statementLedger, balance, statementRange.label);
    toast.success("Statement PDF downloaded");
    toast.success("Statement exported (text format — PDF coming soon)");
  };

  const addCompareDealer = (id: string) => {
    if (compareIds.length >= MAX_COMPARE || compareIds.includes(id)) return;
    setCompareIds([...compareIds, id]);
  };

  const salesColumns: Column<Invoice>[] = [
    { key: "number", header: "Invoice #", cell: (r) => <span className="font-mono text-xs">{r.invoiceNumber}</span>, sortValue: (r) => r.invoiceNumber },
    { key: "dealer", header: "Dealer", cell: (r) => r.dealerName, sortValue: (r) => r.dealerName },
    { key: "date", header: "Date", cell: (r) => format(parseISO(r.invoiceDate), "dd MMM yyyy"), sortValue: (r) => r.invoiceDate },
    { key: "total", header: "Amount", cell: (r) => formatCurrency(r.grandTotal), sortValue: (r) => r.grandTotal, align: "right" },
    { key: "status", header: "Status", cell: (r) => <InvoiceStatusBadge status={r.status} /> },
  ];

  const paymentColumns: Column<Payment>[] = [
    { key: "date", header: "Date", cell: (r) => format(parseISO(r.paymentDate), "dd MMM yyyy"), sortValue: (r) => r.paymentDate },
    { key: "dealer", header: "Dealer", cell: (r) => r.dealerName, sortValue: (r) => r.dealerName },
    { key: "amount", header: "Amount", cell: (r) => formatCurrency(r.amount), sortValue: (r) => r.amount, align: "right" },
    { key: "mode", header: "Mode", cell: (r) => <PaymentModePill mode={r.mode} /> },
    { key: "ref", header: "Reference", cell: (r) => r.reference || "—" },
  ];

  const agingColumns: Column<AgingEntry>[] = [
    { key: "invoice", header: "Invoice", cell: (r) => <Link href={`/dashboard/invoices/${r.invoice.id}`} className="font-mono text-xs hover:underline">{r.invoice.invoiceNumber}</Link> },
    { key: "dealer", header: "Dealer", cell: (r) => r.invoice.dealerName, sortValue: (r) => r.invoice.dealerName },
    { key: "due", header: "Due Date", cell: (r) => format(parseISO(r.invoice.dueDate), "dd MMM yyyy"), sortValue: (r) => r.invoice.dueDate },
    { key: "days", header: "Days Overdue", cell: (r) => r.daysOverdue || "—", sortValue: (r) => r.daysOverdue, align: "right" },
    { key: "bucket", header: "Bucket", cell: (r) => <AgingBucketPill bucket={r.bucket} label={r.bucket} /> },
    { key: "amount", header: "Outstanding", cell: (r) => formatCurrency(r.outstanding), sortValue: (r) => r.outstanding, align: "right" },
  ];

  if (!can("reports.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Reports & Analytics"
        description="Sales, collections, aging, and dealer insights"
        search={activeTab === "sales" ? salesSearch : undefined}
        onSearchChange={activeTab === "sales" ? setSalesSearch : undefined}
        searchPlaceholder="Search invoices..."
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
        filterPanel={
          activeTab === "statement" ? (
            <>
              <Select value={selectedDealer} onValueChange={setSelectedDealer}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select dealer" /></SelectTrigger>
                <SelectContent>
                  {data.dealers.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statementPeriod} onValueChange={(v) => setStatementPeriod(v as typeof statementPeriod)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="year">This Year</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : undefined
        }
        actions={
          activeTab === "statement" && dealer ? (
            <>
              <Button variant="outline" size="sm" onClick={handleExportStatementExcel}><FileSpreadsheet className="h-4 w-4" /> Excel</Button>
              <Button variant="outline" size="sm" onClick={handleExportStatementPdf}><FileText className="h-4 w-4" /> Export PDF</Button>
            </>
          ) : undefined
        }
      />

      <p className="mb-4 text-sm text-muted-foreground">
        Period: <span className="font-medium text-foreground">{dateRange.label}</span>
      </p>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="flex flex-wrap h-auto gap-1">
          {TAB_CONFIG.filter((t) => visibleTabs.includes(t.id)).map((t) => (
            <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>
          ))}
        </TabsList>

        {/* Sales Tab */}
        <TabsContent value="sales" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard title="Total Sales" value={formatCurrency(data.salesTotal)} icon={FileSpreadsheet} />
            <StatCard title="Invoice Count" value={String(data.filteredInvoices.length)} icon={FileText} />
            <StatCard title="Avg Invoice Value" value={formatCurrency(data.filteredInvoices.length ? data.salesTotal / data.filteredInvoices.length : 0)} icon={FileSpreadsheet} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExportSales}><FileSpreadsheet className="h-4 w-4" /> Export Excel</Button>
          </div>

          {data.salesTrend.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Sales Trend</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.salesTrend}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                    <Line type="monotone" dataKey="amount" stroke={CHART_LINE} strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <DataTable
            data={filteredSalesInvoices}
            columns={salesColumns}
            keyExtractor={(r) => r.id}
            pageSize={15}
            onRowClick={(r) => router.push(`/dashboard/invoices/${r.id}`)}
          />
        </TabsContent>

        {/* Collections Tab */}
        {canFinancial && (
          <TabsContent value="collections" className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <StatCard title="Total Collections" value={formatCurrency(data.collectionsTotal)} icon={FileSpreadsheet} />
              <StatCard
                title="Collection Rate"
                value={data.salesTotal > 0 ? `${((data.collectionsTotal / data.salesTotal) * 100).toFixed(1)}%` : "—"}
                icon={FileSpreadsheet}
              />
            </div>

            <Button variant="outline" onClick={handleExportPayments}><FileSpreadsheet className="h-4 w-4" /> Export Excel</Button>

            {data.paymentModes.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Collections by Payment Mode</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={data.paymentModes} cx="50%" cy="50%" outerRadius={90} dataKey="amount" nameKey="name" label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                        {data.paymentModes.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            <DataTable data={data.filteredPayments} columns={paymentColumns} keyExtractor={(r) => r.id} pageSize={15} />
          </TabsContent>
        )}

        {/* Aging Tab */}
        {canFinancial && (
          <TabsContent value="aging" className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              {data.agingSummary.map((b) => (
                <StatCard key={b.bucket} title={b.label} value={formatCurrency(b.amount)} icon={FileText} trend={{ value: `${b.count} invoices`, positive: b.bucket === "current" }} />
              ))}
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Aging Distribution</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data.agingSummary.map((b) => ({ name: b.label, amount: b.amount, count: b.count }))}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                    <Tooltip formatter={(v, name) => [name === "amount" ? formatCurrency(Number(v)) : v, name === "amount" ? "Amount" : "Count"]} />
                    <Bar dataKey="amount" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Aging Bucket Summary</CardTitle></CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left">Bucket</th>
                      <th className="px-4 py-2 text-right">Count</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                      <th className="px-4 py-2 text-right">% of Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.agingSummary.map((b) => {
                      const total = data.agingSummary.reduce((s, x) => s + x.amount, 0);
                      const pct = total > 0 ? (b.amount / total) * 100 : 0;
                      return (
                        <tr key={b.bucket} className="border-b">
                          <td className="px-4 py-2 font-medium">{b.label}</td>
                          <td className="px-4 py-2 text-right">{b.count}</td>
                          <td className="px-4 py-2 text-right">{formatCurrency(b.amount)}</td>
                          <td className="px-4 py-2 text-right">{pct.toFixed(1)}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Outstanding by Dealer</CardTitle></CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left">Dealer</th>
                      <th className="px-4 py-2 text-left">City</th>
                      <th className="px-4 py-2 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.outstandingByDealer.map(({ dealer: d, outstanding }) => (
                      <tr key={d.id} className="border-b">
                        <td className="px-4 py-2 font-medium">
                          <Link href={`/dashboard/dealers/${d.id}`} className="hover:underline">{d.name}</Link>
                        </td>
                        <td className="px-4 py-2">{d.city}</td>
                        <td className="px-4 py-2 text-right font-medium text-amber-600">{formatCurrency(outstanding)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <DataTable data={data.agingEntries} columns={agingColumns} keyExtractor={(r) => r.invoice.id} pageSize={20} />
          </TabsContent>
        )}

        {/* Dealer Statement Tab */}
        {canFinancial && (
          <TabsContent value="statement" className="mt-4 space-y-4">
            {dealer ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Statement — {dealer.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Period: {statementRange.label} · Balance: {formatCurrency(getDealerOutstanding(dealer, data.invoices, data.payments))}
                  </p>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2 text-left">Date</th>
                        <th className="px-4 py-2 text-left">Ref</th>
                        <th className="px-4 py-2 text-left">Description</th>
                        <th className="px-4 py-2 text-right">Debit</th>
                        <th className="px-4 py-2 text-right">Credit</th>
                        <th className="px-4 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statementLedger.map((e) => (
                        <tr key={e.id} className="border-b">
                          <td className="px-4 py-2">{format(parseISO(e.date), "dd MMM yyyy")}</td>
                          <td className="px-4 py-2 font-mono text-xs">{e.reference}</td>
                          <td className="px-4 py-2">{e.description}</td>
                          <td className="px-4 py-2 text-right">{e.debit ? formatCurrency(e.debit) : "—"}</td>
                          <td className="px-4 py-2 text-right">{e.credit ? formatCurrency(e.credit) : "—"}</td>
                          <td className="px-4 py-2 text-right font-medium">{formatCurrency(e.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            ) : (
              <p className="py-12 text-center text-muted-foreground">Select a dealer to view their statement</p>
            )}
          </TabsContent>
        )}

        {/* Dealer Comparison Tab */}
        <TabsContent value="comparison" className="mt-4 space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                {compareIds.map((id) => {
                  const d = data.dealers.find((dealer) => dealer.id === id);
                  if (!d) return null;
                  return (
                    <Badge key={id} variant="secondary" className="gap-1 pr-1 py-1.5">
                      {d.name}
                      <button onClick={() => setCompareIds(compareIds.filter((cid) => cid !== id))} className="ml-1 hover:text-destructive">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  );
                })}
                {compareIds.length < MAX_COMPARE && (
                  <Select onValueChange={addCompareDealer}>
                    <SelectTrigger className="w-56"><SelectValue placeholder="Add dealer (max 4)..." /></SelectTrigger>
                    <SelectContent>
                      {data.dealers.filter((d) => !compareIds.includes(d.id)).map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {compareIds.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setCompareIds([])}>Clear all</Button>
                )}
              </div>
            </CardContent>
          </Card>

          {compareStats.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">Select up to {MAX_COMPARE} dealers to compare side by side</p>
          ) : (
            <>
              <Card>
                <CardHeader><CardTitle className="text-base">Sales Comparison</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={compareStats.map((s) => ({ name: s.dealer.name.slice(0, 15), sales: s.sales, collections: s.collections }))}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="name" />
                      <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                      <Bar dataKey="sales" fill={CHART_PRIMARY} name="Sales" radius={[3, 3, 0, 0]} />
                      {canFinancial && <Bar dataKey="collections" fill="#d97706" name="Collections" radius={[4, 4, 0, 0]} />}
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-3 text-left font-medium w-36">Metric</th>
                        {compareStats.map((s) => (
                          <th key={s.dealer.id} className="px-4 py-3 text-left font-medium min-w-[160px]">
                            <Link href={`/dashboard/dealers/${s.dealer.id}`} className="hover:underline">{s.dealer.name}</Link>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: "Sales (Period)", render: (s: typeof compareStats[0]) => formatCurrency(s.sales) },
                        ...(canFinancial ? [
                          { label: "Collections", render: (s: typeof compareStats[0]) => formatCurrency(s.collections) },
                          { label: "Outstanding", render: (s: typeof compareStats[0]) => formatCurrency(s.outstanding) },
                        ] : []),
                        { label: "Invoice Count", render: (s: typeof compareStats[0]) => s.invoiceCount },
                        { label: "City", render: (s: typeof compareStats[0]) => `${s.dealer.city}, ${s.dealer.state}` },
                        { label: "Credit Terms", render: (s: typeof compareStats[0]) => `${s.dealer.creditTermsDays} days` },
                      ].map((row) => (
                        <tr key={row.label} className="border-b hover:bg-muted/20">
                          <td className="px-4 py-3 font-medium text-muted-foreground">{row.label}</td>
                          {compareStats.map((s) => (
                            <td key={s.dealer.id} className="px-4 py-3">{row.render(s)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Product Analytics Tab */}
        <TabsContent value="products" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <StatCard title="Products Sold" value={String(data.productList.length)} icon={FileSpreadsheet} />
            <StatCard title="Product Revenue" value={formatCurrency(data.productList.reduce((s, p) => s + p.revenue, 0))} icon={FileSpreadsheet} />
          </div>

          {data.categoryData.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Revenue by Category</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={data.categoryData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                    <Bar dataKey="value" fill={CHART_PRIMARY} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Top Products by Revenue</CardTitle></CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left">Product</th>
                    <th className="px-4 py-2 text-left">Category</th>
                    <th className="px-4 py-2 text-right">Qty Sold</th>
                    <th className="px-4 py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.productList.slice(0, 20).map((p) => (
                    <tr key={p.name} className="border-b">
                      <td className="px-4 py-2 font-medium">{p.name}</td>
                      <td className="px-4 py-2"><CategoryPill value={p.category} /></td>
                      <td className="px-4 py-2 text-right">{p.qty}</td>
                      <td className="px-4 py-2 text-right font-medium">{formatCurrency(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {canFinancial && (
          <TabsContent value="compliance" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">GST & Purchase Exports (Lite)</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    exportGstr1Summary(data.filteredInvoices, `gstr1_b2b_${dateRange.label.replace(/\s+/g, "_")}`);
                    toast.success("GSTR-1 B2B summary exported");
                  }}
                >
                  <FileSpreadsheet className="mr-1 h-4 w-4" /> Export GSTR-1 B2B
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    exportHsnSummary(data.filteredInvoices, `hsn_summary_${dateRange.label.replace(/\s+/g, "_")}`);
                    toast.success("HSN-wise summary exported");
                  }}
                >
                  <FileSpreadsheet className="mr-1 h-4 w-4" /> Export HSN Summary
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const purchases = getPurchases();
                    exportPurchaseRegister(purchases, `purchase_register_${new Date().toISOString().split("T")[0]}`);
                    toast.success("Purchase register exported");
                  }}
                >
                  <FileSpreadsheet className="mr-1 h-4 w-4" /> Export Purchase Register
                </Button>
              </CardContent>
            </Card>
            <p className="text-xs text-muted-foreground">
              Lite compliance exports for demo purposes. GSTR-1 includes billable invoices in the selected date range.
            </p>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
