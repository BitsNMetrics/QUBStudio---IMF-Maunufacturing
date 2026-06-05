"use client";

import { Suspense, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO, isWithinInterval } from "date-fns";
import { Plus, FileMinus } from "lucide-react";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { DateRangePicker, getDateRangeFromPreset, type DateRangePreset } from "@/components/shared/date-range-picker";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getCreditNotes, getDealers, getInvoiceById } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Invoice } from "@/types";

function CreditNotesContent() {
  const router = useRouter();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const canCreate = can("invoices.create");

  const [search, setSearch] = useState("");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const creditNotes = useMemo(() => { void tick; return getCreditNotes(); }, [tick]);
  const dealers = useMemo(() => { void tick; return getDealers(); }, [tick]);
  const dateRange = useMemo(
    () => getDateRangeFromPreset(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  const filtered = useMemo(() => {
    return creditNotes.filter((cn) => {
      const matchSearch =
        cn.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
        cn.dealerName.toLowerCase().includes(search.toLowerCase());
      const matchDealer = dealerFilter === "all" || cn.dealerId === dealerFilter;
      const matchDate = isWithinInterval(parseISO(cn.invoiceDate), {
        start: dateRange.from,
        end: dateRange.to,
      });
      return matchSearch && matchDealer && matchDate;
    });
  }, [creditNotes, search, dealerFilter, dateRange]);

  const activeFilters: FilterChip[] = [];
  if (dealerFilter !== "all") {
    const dealer = dealers.find((d) => d.id === dealerFilter);
    activeFilters.push({ key: "dealer", label: "Dealer", value: dealer?.name || dealerFilter });
  }
  if (datePreset !== "all") activeFilters.push({ key: "date", label: "Period", value: dateRange.label });

  const clearFilters = () => {
    setDealerFilter("all");
    setDatePreset("all");
    setCustomFrom("");
    setCustomTo("");
    setSearch("");
  };

  const removeFilter = (key: string) => {
    if (key === "dealer") setDealerFilter("all");
    if (key === "date") { setDatePreset("all"); setCustomFrom(""); setCustomTo(""); }
  };

  const columns: Column<Invoice>[] = [
    {
      key: "invoiceNumber",
      header: "Credit Note #",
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
      key: "sourceInvoice",
      header: "Source Invoice",
      cell: (row) => {
        const source = row.linkedInvoiceId ? getInvoiceById(row.linkedInvoiceId) : undefined;
        return source ? (
          <Link href={`/dashboard/invoices/${source.id}`} className="font-mono text-sm text-primary hover:underline">
            {source.invoiceNumber}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      key: "grandTotal",
      header: "Credit Amount",
      align: "right",
      sortValue: (row) => row.grandTotal,
      cell: (row) => <span className="font-medium text-red-600">-{formatCurrency(row.grandTotal)}</span>,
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
  ];

  const totalCredit = filtered.reduce((s, cn) => s + cn.grandTotal, 0);

  return (
    <div>
      <PageToolbar
        title="Credit Notes"
        description={`${creditNotes.length} credit notes · ${formatCurrency(totalCredit)} in period`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search credit note # or dealer..."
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
          <Select value={dealerFilter} onValueChange={setDealerFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Dealer" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Dealers</SelectItem>
              {dealers.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        primaryAction={
          canCreate ? (
            <Link href="/dashboard/credit-notes/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> New Credit Note</Button>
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
        columnVisibilityKey="credit-notes"
        rowActions={rowActions}
        emptyIcon={FileMinus}
        emptyTitle="No credit notes found"
        emptyDescription="Issue a credit note against an invoice for returns or adjustments"
        emptyAction={canCreate ? { label: "New Credit Note", onClick: () => window.location.href = "/dashboard/credit-notes/new" } : undefined}
      />
    </div>
  );
}

export default function CreditNotesPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <CreditNotesContent />
    </Suspense>
  );
}
