"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Users, GitCompareArrows } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { StatusDot } from "@/components/shared/status-dot";
import { ActiveStatusPill } from "@/components/shared/value-pill";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getDealers, getInvoices, getPayments, deleteDealer } from "@/lib/repositories";
import { getDealerOutstanding } from "@/lib/services/ledgerService";
import { exportToExcel } from "@/lib/services/exportService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Dealer } from "@/types";

type DealerRow = Dealer & { outstanding: number };

const INDIAN_STATES = [
  "Maharashtra", "Gujarat", "Karnataka", "Rajasthan", "Madhya Pradesh",
  "Uttar Pradesh", "Delhi", "Tamil Nadu", "Telangana", "Andhra Pradesh",
];

const OUTSTANDING_RANGES = [
  { value: "all", label: "All Outstanding" },
  { value: "zero", label: "Zero (₹0)" },
  { value: "low", label: "₹1 – ₹50,000" },
  { value: "medium", label: "₹50,001 – ₹1,00,000" },
  { value: "high", label: "Above ₹1,00,000" },
] as const;

function matchesOutstandingRange(amount: number, range: string): boolean {
  if (range === "all") return true;
  if (range === "zero") return amount === 0;
  if (range === "low") return amount > 0 && amount <= 50000;
  if (range === "medium") return amount > 50000 && amount <= 100000;
  if (range === "high") return amount > 100000;
  return true;
}

export default function DealersPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("dealers.manage");

  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [outstandingFilter, setOutstandingFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const dealers = useMemo(() => {
    void tick;
    const invoices = getInvoices();
    const payments = getPayments();
    return getDealers().map((d) => ({
      ...d,
      outstanding: getDealerOutstanding(d, invoices, payments),
    }));
  }, [tick]);

  const states = useMemo(() => {
    const unique = new Set(dealers.map((d) => d.state));
    return Array.from(unique).sort();
  }, [dealers]);

  const filtered = useMemo(() => {
    return dealers.filter((d) => {
      const q = search.toLowerCase();
      const matchSearch =
        d.name.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.gstin.toLowerCase().includes(q) ||
        d.contactPerson.toLowerCase().includes(q) ||
        d.phone.includes(q);
      const matchState = stateFilter === "all" || d.state === stateFilter;
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && d.isActive) ||
        (statusFilter === "inactive" && !d.isActive);
      const matchOutstanding = matchesOutstandingRange(d.outstanding, outstandingFilter);
      return matchSearch && matchState && matchStatus && matchOutstanding;
    });
  }, [dealers, search, stateFilter, statusFilter, outstandingFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    if (stateFilter !== "all") chips.push({ key: "state", label: "State", value: stateFilter });
    if (statusFilter !== "all") chips.push({ key: "status", label: "Status", value: statusFilter === "active" ? "Active" : "Inactive" });
    if (outstandingFilter !== "all") {
      const label = OUTSTANDING_RANGES.find((r) => r.value === outstandingFilter)?.label || outstandingFilter;
      chips.push({ key: "outstanding", label: "Outstanding", value: label });
    }
    return chips;
  }, [stateFilter, statusFilter, outstandingFilter]);

  const handleRemoveFilter = (key: string) => {
    if (key === "state") setStateFilter("all");
    if (key === "status") setStatusFilter("all");
    if (key === "outstanding") setOutstandingFilter("all");
  };

  const handleClearAll = () => {
    setStateFilter("all");
    setStatusFilter("all");
    setOutstandingFilter("all");
    setSearch("");
  };

  const handleExport = () => {
    const data = filtered.map((d) => ({
      Name: d.name,
      Contact: d.contactPerson,
      Phone: d.phone,
      Email: d.email,
      City: d.city,
      State: d.state,
      GSTIN: d.gstin,
      "Credit Terms (days)": d.creditTermsDays,
      "Credit Limit": d.creditLimit ?? "",
      Outstanding: d.outstanding,
      Status: d.isActive ? "Active" : "Inactive",
      Tags: d.tags?.join(", ") || "",
    }));
    exportToExcel(data, `dealers_${new Date().toISOString().split("T")[0]}`, "Dealers");
    toast.success("Dealer list exported to Excel");
  };

  const handleDelete = () => {
    if (!deleteId) return;
    const result = deleteDealer(deleteId);
    if (!result.ok) {
      toast.error(result.error);
      setDeleteId(null);
      return;
    }
    toast.success("Dealer deleted");
    setDeleteId(null);
    refresh();
  };

  const columns: Column<DealerRow>[] = [
    {
      key: "name",
      header: "Dealer",
      sortValue: (d) => d.name,
      cell: (d) => (
        <div>
          <p className="font-medium">{d.name}</p>
          <p className="text-xs text-muted-foreground">{d.contactPerson}</p>
          {d.tags && d.tags.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {d.tags.slice(0, 2).map((tag) => (
                <Badge key={tag} variant="outline" className="text-[10px] px-1 py-0">{tag}</Badge>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      sortValue: (d) => `${d.city} ${d.state}`,
      cell: (d) => <span className="text-muted-foreground">{d.city}, {d.state}</span>,
    },
    {
      key: "gstin",
      header: "GSTIN",
      sortValue: (d) => d.gstin,
      cell: (d) => <span className="font-mono text-xs">{d.gstin}</span>,
    },
    {
      key: "credit",
      header: "Credit",
      sortValue: (d) => d.creditTermsDays,
      cell: (d) => (
        <div className="text-sm">
          <p>{d.creditTermsDays} days</p>
          {d.creditLimit != null && (
            <p className="text-xs text-muted-foreground">Limit {formatCurrency(d.creditLimit)}</p>
          )}
        </div>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      sortValue: (d) => d.outstanding,
      cell: (d) => (
        <span className={d.outstanding > 0 ? "font-medium text-amber-600" : "font-medium"}>
          {formatCurrency(d.outstanding)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (d) => (d.isActive ? 1 : 0),
      cell: (d) => (
        <div className="inline-flex items-center gap-2">
          <StatusDot variant={d.isActive ? "success" : "neutral"} />
          <ActiveStatusPill active={d.isActive} />
        </div>
      ),
    },
  ];

  const rowActions = [
    { label: "View", onClick: (d: DealerRow) => router.push(`/dashboard/dealers/${d.id}`) },
    ...(canManage ? [
      { label: "Edit", onClick: (d: DealerRow) => router.push(`/dashboard/dealers/${d.id}/edit`) },
      { label: "Delete", onClick: (d: DealerRow) => setDeleteId(d.id), destructive: true },
    ] : []),
  ];

  return (
    <div>
      <PageToolbar
        title="Dealer Management"
        description={`${dealers.length} dealers registered`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search dealers by name, city, GSTIN..."
        onRefresh={refresh}
        onExport={handleExport}
        filterPanel={
          <>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="State" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {states.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                {INDIAN_STATES.filter((s) => !states.includes(s)).map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={outstandingFilter} onValueChange={setOutstandingFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Outstanding" /></SelectTrigger>
              <SelectContent>
                {OUTSTANDING_RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        actions={
          <Link href="/dashboard/dealers/compare">
            <Button variant="outline" size="sm"><GitCompareArrows className="h-4 w-4" /> Compare</Button>
          </Link>
        }
        primaryAction={
          canManage ? (
            <Link href="/dashboard/dealers/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> Add Dealer</Button>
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

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(d) => d.id}
        columnVisibilityKey="dealers"
        rowActions={rowActions}
        emptyIcon={Users}
        emptyTitle="No dealers found"
        emptyDescription="Try adjusting your filters or add a new dealer"
        emptyAction={canManage ? { label: "Add Dealer", onClick: () => router.push("/dashboard/dealers/new") } : undefined}
        onRowClick={(d) => router.push(`/dashboard/dealers/${d.id}`)}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Dealer"
        description="This will permanently remove the dealer record. Invoices and payments linked to this dealer will remain."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
