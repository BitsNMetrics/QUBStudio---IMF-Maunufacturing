"use client";

import { Suspense, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO, isWithinInterval } from "date-fns";
import { Plus, FileCheck } from "lucide-react";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { DateRangePicker, getDateRangeFromPreset, type DateRangePreset } from "@/components/shared/date-range-picker";
import { ValuePill } from "@/components/shared/value-pill";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccessDenied } from "@/components/shared/access-denied";
import { getQuotations, getDealers } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Quotation, QuotationStatus } from "@/types";

const statusVariant: Record<QuotationStatus, "neutral" | "info" | "success" | "purple" | "warning"> = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  converted: "purple",
  expired: "warning",
};

function QuotationsContent() {
  const router = useRouter();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const canView = can("quotations.view");
  const canCreate = can("quotations.manage");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const quotations = useMemo(() => { void tick; return getQuotations(); }, [tick]);
  const dealers = useMemo(() => { void tick; return getDealers(); }, [tick]);
  const dateRange = useMemo(
    () => getDateRangeFromPreset(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  if (!canView) return <AccessDenied />;

  const filtered = quotations.filter((q) => {
    const matchSearch =
      q.quotationNumber.toLowerCase().includes(search.toLowerCase()) ||
      q.dealerName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || q.status === statusFilter;
    const matchDealer = dealerFilter === "all" || q.dealerId === dealerFilter;
    const matchDate = isWithinInterval(parseISO(q.quotationDate), {
      start: dateRange.from,
      end: dateRange.to,
    });
    return matchSearch && matchStatus && matchDealer && matchDate;
  });

  const activeFilters: FilterChip[] = [];
  if (statusFilter !== "all") activeFilters.push({ key: "status", label: "Status", value: statusFilter });
  if (dealerFilter !== "all") {
    const dealer = dealers.find((d) => d.id === dealerFilter);
    activeFilters.push({ key: "dealer", label: "Dealer", value: dealer?.name || dealerFilter });
  }
  if (datePreset !== "all") activeFilters.push({ key: "date", label: "Period", value: dateRange.label });

  const columns: Column<Quotation>[] = [
    {
      key: "number",
      header: "Quotation #",
      sortValue: (q) => q.quotationNumber,
      cell: (q) => (
        <Link href={`/dashboard/quotations/${q.id}`} className="font-mono font-medium text-primary hover:underline">
          {q.quotationNumber}
        </Link>
      ),
    },
    { key: "dealer", header: "Dealer", sortValue: (q) => q.dealerName, cell: (q) => q.dealerName },
    {
      key: "date",
      header: "Date",
      sortValue: (q) => q.quotationDate,
      cell: (q) => format(parseISO(q.quotationDate), "dd MMM yyyy"),
    },
    {
      key: "validUntil",
      header: "Valid Until",
      sortValue: (q) => q.validUntil,
      cell: (q) => format(parseISO(q.validUntil), "dd MMM yyyy"),
    },
    {
      key: "total",
      header: "Amount",
      align: "right",
      sortValue: (q) => q.grandTotal,
      cell: (q) => <span className="font-medium">{formatCurrency(q.grandTotal)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (q) => (
        <ValuePill variant={statusVariant[q.status]} className="capitalize">
          {q.status}
        </ValuePill>
      ),
    },
  ];

  return (
    <div>
      <PageToolbar
        title="Quotations"
        description={`${quotations.length} quotations`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search quotation # or dealer..."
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
                {(["draft", "sent", "accepted", "converted", "expired"] as QuotationStatus[]).map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={dealerFilter} onValueChange={setDealerFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Dealer" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dealers</SelectItem>
                {dealers.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        }
        primaryAction={
          canCreate ? (
            <Link href="/dashboard/quotations/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> New Quotation</Button>
            </Link>
          ) : undefined
        }
      />

      <FilterBar
        className="mb-4"
        activeFilters={activeFilters}
        onRemoveFilter={(key) => {
          if (key === "status") setStatusFilter("all");
          if (key === "dealer") setDealerFilter("all");
          if (key === "date") { setDatePreset("all"); setCustomFrom(""); setCustomTo(""); }
        }}
        onClearAll={() => { setStatusFilter("all"); setDealerFilter("all"); setDatePreset("all"); setCustomFrom(""); setCustomTo(""); setSearch(""); }}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(q) => q.id}
        columnVisibilityKey="quotations"
        emptyIcon={FileCheck}
        emptyTitle="No quotations found"
        emptyDescription="Create a quotation to send proforma pricing to dealers"
        emptyAction={canCreate ? { label: "New Quotation", onClick: () => router.push("/dashboard/quotations/new") } : undefined}
        onRowClick={(q) => router.push(`/dashboard/quotations/${q.id}`)}
      />
    </div>
  );
}

export default function QuotationsPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-muted-foreground">Loading...</div>}>
      <QuotationsContent />
    </Suspense>
  );
}
