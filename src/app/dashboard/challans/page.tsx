"use client";

import { Suspense, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO, isWithinInterval } from "date-fns";
import { Plus, Truck } from "lucide-react";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { DateRangePicker, getDateRangeFromPreset, type DateRangePreset } from "@/components/shared/date-range-picker";
import { ValuePill } from "@/components/shared/value-pill";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getChallans, getDealers } from "@/lib/repositories";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { DeliveryChallan, ChallanStatus } from "@/types";

const statusVariant: Record<ChallanStatus, "neutral" | "info" | "success"> = {
  draft: "neutral",
  dispatched: "info",
  delivered: "success",
};

function ChallansContent() {
  const router = useRouter();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const canCreate = can("invoices.create");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const challans = useMemo(() => { void tick; return getChallans(); }, [tick]);
  const dealers = useMemo(() => { void tick; return getDealers(); }, [tick]);
  const dateRange = useMemo(
    () => getDateRangeFromPreset(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  const filtered = useMemo(() => {
    return challans.filter((c) => {
      const matchSearch =
        c.challanNumber.toLowerCase().includes(search.toLowerCase()) ||
        c.dealerName.toLowerCase().includes(search.toLowerCase()) ||
        (c.linkedInvoiceNumber?.toLowerCase().includes(search.toLowerCase()) ?? false);
      const matchStatus = statusFilter === "all" || c.status === statusFilter;
      const matchDealer = dealerFilter === "all" || c.dealerId === dealerFilter;
      const matchDate = isWithinInterval(parseISO(c.challanDate), {
        start: dateRange.from,
        end: dateRange.to,
      });
      return matchSearch && matchStatus && matchDealer && matchDate;
    });
  }, [challans, search, statusFilter, dealerFilter, dateRange]);

  const activeFilters: FilterChip[] = [];
  if (statusFilter !== "all") activeFilters.push({ key: "status", label: "Status", value: statusFilter });
  if (dealerFilter !== "all") {
    const dealer = dealers.find((d) => d.id === dealerFilter);
    activeFilters.push({ key: "dealer", label: "Dealer", value: dealer?.name || dealerFilter });
  }
  if (datePreset !== "all") activeFilters.push({ key: "date", label: "Period", value: dateRange.label });

  const clearFilters = () => {
    setStatusFilter("all");
    setDealerFilter("all");
    setDatePreset("all");
    setCustomFrom("");
    setCustomTo("");
    setSearch("");
  };

  const removeFilter = (key: string) => {
    if (key === "status") setStatusFilter("all");
    if (key === "dealer") setDealerFilter("all");
    if (key === "date") { setDatePreset("all"); setCustomFrom(""); setCustomTo(""); }
  };

  const columns: Column<DeliveryChallan>[] = [
    {
      key: "challanNumber",
      header: "Challan #",
      sortValue: (row) => row.challanNumber,
      cell: (row) => (
        <Link href={`/dashboard/challans/${row.id}`} className="font-mono font-medium text-primary hover:underline">
          {row.challanNumber}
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
      key: "challanDate",
      header: "Date",
      sortValue: (row) => parseISO(row.challanDate).getTime(),
      cell: (row) => format(parseISO(row.challanDate), "dd MMM yyyy"),
    },
    {
      key: "linkedInvoice",
      header: "Linked Invoice",
      cell: (row) =>
        row.linkedInvoiceNumber ? (
          <span className="font-mono text-sm">{row.linkedInvoiceNumber}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "items",
      header: "Items",
      align: "right",
      sortValue: (row) => row.lineItems.length,
      cell: (row) => row.lineItems.length,
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (row) => row.status,
      cell: (row) => (
        <ValuePill variant={statusVariant[row.status]} className="capitalize">
          {row.status}
        </ValuePill>
      ),
    },
  ];

  const rowActions = [
    { label: "View", onClick: (row: DeliveryChallan) => router.push(`/dashboard/challans/${row.id}`) },
  ];

  return (
    <div>
      <PageToolbar
        title="Delivery Challans"
        description={`${challans.length} total challans`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search challan #, dealer, or invoice..."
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
                {(["draft", "dispatched", "delivered"] as ChallanStatus[]).map((s) => (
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
          </>
        }
        primaryAction={
          canCreate ? (
            <Link href="/dashboard/challans/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> New Challan</Button>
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

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(row) => row.id}
        columnVisibilityKey="challans"
        rowActions={rowActions}
        emptyIcon={Truck}
        emptyTitle="No delivery challans found"
        emptyDescription="Create a challan to track goods dispatched to dealers"
        emptyAction={canCreate ? { label: "New Challan", onClick: () => window.location.href = "/dashboard/challans/new" } : undefined}
      />
    </div>
  );
}

export default function ChallansPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <ChallansContent />
    </Suspense>
  );
}
