"use client";

import { Suspense, useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, parseISO, isWithinInterval } from "date-fns";
import { Plus, FileText, IndianRupee, AlertCircle, Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { DateRangePicker, getDateRangeFromPreset, type DateRangePreset } from "@/components/shared/date-range-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { getInvoices, getDealers } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Invoice, InvoiceStatus } from "@/types";

function InvoicesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const canCreate = can("invoices.create");
  const canEdit = can("invoices.edit");
  const canPay = can("payments.manage");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get("status") || "all");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);

  const invoices = useMemo(() => { void tick; return getInvoices(); }, [tick]);
  const dealers = useMemo(() => { void tick; return getDealers(); }, [tick]);
  const dateRange = useMemo(
    () => getDateRangeFromPreset(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      const matchSearch =
        inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
        inv.dealerName.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "all" || inv.status === statusFilter;
      const matchDealer = dealerFilter === "all" || inv.dealerId === dealerFilter;
      const matchDate = isWithinInterval(parseISO(inv.invoiceDate), {
        start: dateRange.from,
        end: dateRange.to,
      });
      const matchOverdue = !overdueOnly || inv.status === "overdue";
      return matchSearch && matchStatus && matchDealer && matchDate && matchOverdue;
    });
  }, [invoices, search, statusFilter, dealerFilter, dateRange, overdueOnly]);

  const kpis = useMemo(() => {
    const active = invoices.filter((i) => i.status !== "void" && i.status !== "draft");
    const outstanding = active.reduce((s, i) => s + getOutstandingAmount(i), 0);
    const overdueCount = invoices.filter((i) => i.status === "overdue").length;
    const draftCount = invoices.filter((i) => i.status === "draft").length;
    const periodTotal = invoices
      .filter(
        (i) =>
          i.status !== "void" &&
          i.status !== "draft" &&
          isWithinInterval(parseISO(i.invoiceDate), { start: dateRange.from, end: dateRange.to })
      )
      .reduce((s, i) => s + i.grandTotal, 0);
    return { outstanding, overdueCount, draftCount, periodTotal };
  }, [invoices, dateRange]);

  const activeFilters: FilterChip[] = [];
  if (statusFilter !== "all") activeFilters.push({ key: "status", label: "Status", value: statusFilter });
  if (dealerFilter !== "all") {
    const dealer = dealers.find((d) => d.id === dealerFilter);
    activeFilters.push({ key: "dealer", label: "Dealer", value: dealer?.name || dealerFilter });
  }
  if (datePreset !== "all") activeFilters.push({ key: "date", label: "Period", value: dateRange.label });
  if (overdueOnly) activeFilters.push({ key: "overdue", label: "Overdue", value: "Yes" });

  const clearFilters = () => {
    setStatusFilter("all");
    setDealerFilter("all");
    setDatePreset("all");
    setCustomFrom("");
    setCustomTo("");
    setOverdueOnly(false);
    setSearch("");
  };

  const removeFilter = (key: string) => {
    if (key === "status") setStatusFilter("all");
    if (key === "dealer") setDealerFilter("all");
    if (key === "date") { setDatePreset("all"); setCustomFrom(""); setCustomTo(""); }
    if (key === "overdue") setOverdueOnly(false);
  };

  const columns: Column<Invoice>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice #",
      sortValue: (row) => row.invoiceNumber,
      cell: (row) => (
        <Link href={`/dashboard/invoices/${row.id}`} className="font-mono font-medium text-primary hover:underline">
          {row.invoiceNumber}
        </Link>
      ),
    },
    {
      key: "dealerName",
      header: "Dealer",
      sortValue: (row) => row.dealerName,
      cell: (row) => row.dealerName,
    },
    {
      key: "invoiceDate",
      header: "Date",
      sortValue: (row) => parseISO(row.invoiceDate).getTime(),
      cell: (row) => format(parseISO(row.invoiceDate), "dd MMM yyyy"),
    },
    {
      key: "dueDate",
      header: "Due Date",
      sortValue: (row) => parseISO(row.dueDate).getTime(),
      cell: (row) => format(parseISO(row.dueDate), "dd MMM yyyy"),
    },
    {
      key: "grandTotal",
      header: "Amount",
      align: "right",
      sortValue: (row) => row.grandTotal,
      cell: (row) => <span className="font-medium">{formatCurrency(row.grandTotal)}</span>,
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      sortValue: (row) => getOutstandingAmount(row),
      cell: (row) => {
        const out = getOutstandingAmount(row);
        return out > 0 ? (
          <span className="font-medium text-amber-600">{formatCurrency(out)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (row) => row.status,
      cell: (row) => <InvoiceStatusBadge status={row.status} />,
    },
  ];

  const rowActions = [
    { label: "View", onClick: (row: Invoice) => router.push(`/dashboard/invoices/${row.id}`) },
    ...(canEdit ? [{
      label: "Edit",
      onClick: (row: Invoice) => {
        if (row.status === "draft") router.push(`/dashboard/invoices/${row.id}/edit`);
      },
    }] : []),
    ...(canPay ? [{
      label: "Record Payment",
      onClick: (row: Invoice) => {
        if (getOutstandingAmount(row) > 0 && row.status !== "draft" && row.status !== "void") {
          router.push(`/dashboard/payments/new?invoice=${row.id}`);
        }
      },
    }] : []),
  ];

  return (
    <div>
      <PageToolbar
        title="Invoices"
        description={`${invoices.length} total invoices`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search invoice # or dealer..."
        onRefresh={refresh}
        dateRange={
          <DateRangePicker
            preset={datePreset}
            onPresetChange={setDatePreset}
            customFrom={customFrom}
            customTo={customTo}
            onCustomFromChange={setCustomFrom}
            onCustomToChange={setCustomTo}
          />
        }
        filterPanel={
          <>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {(["draft", "sent", "partial", "paid", "overdue", "void"] as InvoiceStatus[]).map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={dealerFilter} onValueChange={setDealerFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Dealer" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dealers</SelectItem>
                {dealers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="rounded border-input"
              />
              <Label className="cursor-pointer font-normal">Overdue only</Label>
            </label>
          </>
        }
        primaryAction={
          canCreate ? (
            <Link href="/dashboard/invoices/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> New Invoice</Button>
            </Link>
          ) : undefined
        }
      />

      <FilterBar
        activeFilters={activeFilters}
        onRemoveFilter={removeFilter}
        onClearAll={clearFilters}
        className="mb-4"
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Period Sales" value={formatCurrency(kpis.periodTotal)} icon={IndianRupee} />
        <StatCard title="Total Outstanding" value={formatCurrency(kpis.outstanding)} icon={FileText} />
        <StatCard title="Overdue Invoices" value={String(kpis.overdueCount)} icon={AlertCircle} />
        <StatCard title="Drafts" value={String(kpis.draftCount)} icon={Clock} />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(row) => row.id}
        columnVisibilityKey="invoices"
        rowActions={rowActions}
        emptyIcon={FileText}
        emptyTitle="No invoices found"
        emptyDescription="Try adjusting your filters or create a new invoice"
        emptyAction={canCreate ? { label: "New Invoice", onClick: () => window.location.href = "/dashboard/invoices/new" } : undefined}
      />
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <InvoicesContent />
    </Suspense>
  );
}
