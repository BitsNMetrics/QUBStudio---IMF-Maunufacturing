"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays, isWithinInterval } from "date-fns";
import { Plus, IndianRupee, AlertCircle, TrendingUp, Calendar } from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PaymentModePill } from "@/components/shared/value-pill";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getPayments, getDealers, getInvoices, deletePayment } from "@/lib/repositories";
import { getDealerOutstanding } from "@/lib/services/ledgerService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Payment, PaymentMode } from "@/types";

const DATE_PRESETS = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "last_30", label: "Last 30 Days" },
  { value: "this_year", label: "This Year" },
] as const;

const PAYMENT_MODES: PaymentMode[] = ["cash", "cheque", "neft", "upi"];

function getDateRange(preset: string): { start: Date; end: Date } | null {
  const now = new Date();
  switch (preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "this_week":
      return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    case "this_month":
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case "last_30":
      return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
    case "this_year":
      return { start: startOfYear(now), end: endOfYear(now) };
    default:
      return null;
  }
}

function allocationSummary(payment: Payment): string {
  if (payment.allocations && payment.allocations.length > 0) {
    if (payment.allocations.length === 1) return payment.allocations[0].invoiceNumber;
    return `${payment.allocations.length} invoices`;
  }
  if (payment.invoiceNumber) return payment.invoiceNumber;
  return "—";
}

export default function PaymentsPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("payments.manage");

  const [search, setSearch] = useState("");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [datePreset, setDatePreset] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const payments = useMemo(() => { void tick; return getPayments(); }, [tick]);
  const dealers = useMemo(() => { void tick; return getDealers(); }, [tick]);
  const invoices = useMemo(() => { void tick; return getInvoices(); }, [tick]);

  const totalOutstanding = useMemo(
    () => dealers.reduce((sum, d) => sum + getDealerOutstanding(d, invoices, payments), 0),
    [dealers, invoices, payments]
  );

  const thisMonthCollected = useMemo(() => {
    const range = getDateRange("this_month");
    if (!range) return 0;
    return payments
      .filter((p) => isWithinInterval(parseISO(p.paymentDate), range))
      .reduce((s, p) => s + p.amount, 0);
  }, [payments]);

  const filtered = useMemo(() => {
    const range = getDateRange(datePreset);
    const q = search.toLowerCase();
    return payments.filter((p) => {
      const matchSearch =
        p.dealerName.toLowerCase().includes(q) ||
        (p.reference || "").toLowerCase().includes(q) ||
        (p.invoiceNumber || "").toLowerCase().includes(q) ||
        p.allocations?.some((a) => a.invoiceNumber.toLowerCase().includes(q));
      const matchDealer = dealerFilter === "all" || p.dealerId === dealerFilter;
      const matchMode = modeFilter === "all" || p.mode === modeFilter;
      const matchDate = !range || isWithinInterval(parseISO(p.paymentDate), range);
      return matchSearch && matchDealer && matchMode && matchDate;
    });
  }, [payments, search, dealerFilter, datePreset, modeFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    if (dealerFilter !== "all") {
      const dealer = dealers.find((d) => d.id === dealerFilter);
      chips.push({ key: "dealer", label: "Dealer", value: dealer?.name || dealerFilter });
    }
    if (datePreset !== "all") {
      const label = DATE_PRESETS.find((p) => p.value === datePreset)?.label || datePreset;
      chips.push({ key: "date", label: "Period", value: label });
    }
    if (modeFilter !== "all") {
      chips.push({ key: "mode", label: "Mode", value: modeFilter.toUpperCase() });
    }
    return chips;
  }, [dealerFilter, datePreset, modeFilter, dealers]);

  const handleRemoveFilter = (key: string) => {
    if (key === "dealer") setDealerFilter("all");
    if (key === "date") setDatePreset("all");
    if (key === "mode") setModeFilter("all");
  };

  const handleClearAll = () => {
    setDealerFilter("all");
    setDatePreset("all");
    setModeFilter("all");
    setSearch("");
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deletePayment(deleteId);
    toast.success("Payment deleted");
    setDeleteId(null);
    refresh();
  };

  const columns: Column<Payment>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (p) => parseISO(p.paymentDate).getTime(),
      cell: (p) => format(parseISO(p.paymentDate), "dd MMM yyyy"),
    },
    {
      key: "dealer",
      header: "Dealer",
      sortValue: (p) => p.dealerName,
      cell: (p) => <span className="font-medium">{p.dealerName}</span>,
    },
    {
      key: "invoices",
      header: "Allocated To",
      cell: (p) => <span className="font-mono text-xs">{allocationSummary(p)}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (p) => p.amount,
      cell: (p) => <span className="font-medium text-primary">{formatCurrency(p.amount)}</span>,
    },
    {
      key: "mode",
      header: "Mode",
      sortValue: (p) => p.mode,
      cell: (p) => <PaymentModePill mode={p.mode} />,
    },
    {
      key: "reference",
      header: "Reference",
      cell: (p) => <span className="text-muted-foreground">{p.reference || "—"}</span>,
    },
  ];

  const rowActions = [
    { label: "View", onClick: (p: Payment) => router.push(`/dashboard/payments/${p.id}`) },
    ...(canManage ? [{ label: "Delete", onClick: (p: Payment) => setDeleteId(p.id), destructive: true }] : []),
  ];

  return (
    <div>
      <PageToolbar
        title="Payment Management"
        description={`${payments.length} payments recorded`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by dealer, reference, invoice..."
        onRefresh={refresh}
        filterPanel={
          <>
            <Select value={dealerFilter} onValueChange={setDealerFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Dealer" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dealers</SelectItem>
                {dealers.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={datePreset} onValueChange={setDatePreset}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Period" /></SelectTrigger>
              <SelectContent>
                {DATE_PRESETS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={modeFilter} onValueChange={setModeFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Mode" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                {PAYMENT_MODES.map((m) => <SelectItem key={m} value={m} className="uppercase">{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        }
        primaryAction={
          canManage ? (
            <Link href="/dashboard/payments/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> Record Payment</Button>
            </Link>
          ) : undefined
        }
      />

      <FilterBar
        className="mb-4"
        activeFilters={activeFilters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={handleClearAll}
      />

      <div className="mb-6 grid gap-3 md:grid-cols-4">
        <StatCard
          title="Total Outstanding"
          value={formatCurrency(totalOutstanding)}
          icon={AlertCircle}
          valueClassName="text-amber-600"
        />
        <StatCard
          title="Total Payments"
          value={String(payments.length)}
          icon={IndianRupee}
        />
        <StatCard
          title="Collected (All Time)"
          value={formatCurrency(payments.reduce((s, p) => s + p.amount, 0))}
          icon={TrendingUp}
          valueClassName="text-green-600"
        />
        <StatCard
          title="This Month"
          value={formatCurrency(thisMonthCollected)}
          icon={Calendar}
          valueClassName="text-green-600"
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(p) => p.id}
        columnVisibilityKey="payments"
        rowActions={rowActions}
        emptyIcon={IndianRupee}
        emptyTitle="No payments found"
        emptyDescription="Try adjusting your filters or record a new payment"
        emptyAction={canManage ? { label: "Record Payment", onClick: () => router.push("/dashboard/payments/new") } : undefined}
        onRowClick={(p) => router.push(`/dashboard/payments/${p.id}`)}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Payment"
        description="This will remove the payment and reverse its allocations on linked invoices."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
