"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { Plus, Factory } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { FormField } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getProductionBatches, getProducts, saveProductionBatch } from "@/lib/repositories";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { ProductionBatch } from "@/types";

export default function ProductionPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("production.manage");

  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [notes, setNotes] = useState("");
  const [productionCost, setProductionCost] = useState<number | undefined>();

  const batches = useMemo(() => { void tick; return getProductionBatches(); }, [tick]);
  const products = useMemo(() => { void tick; return getProducts().filter((p) => p.isActive); }, [tick]);

  const filtered = useMemo(() => {
    return batches.filter((b) => {
      const q = search.toLowerCase();
      const matchSearch =
        b.batchNumber.toLowerCase().includes(q) ||
        b.productName.toLowerCase().includes(q) ||
        (b.notes?.toLowerCase().includes(q) ?? false);
      const matchProduct = productFilter === "all" || b.productId === productFilter;
      return matchSearch && matchProduct;
    });
  }, [batches, search, productFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    if (productFilter === "all") return [];
    const product = products.find((p) => p.id === productFilter);
    return [{ key: "product", label: "Product", value: product?.name || productFilter }];
  }, [productFilter, products]);

  const handleSave = () => {
    const product = products.find((p) => p.id === productId);
    if (!product || quantity <= 0) {
      toast.error("Select product and quantity");
      return;
    }

    saveProductionBatch({
      id: `batch-${Date.now()}`,
      batchNumber: `BATCH/2025/${String(batches.length + 1).padStart(4, "0")}`,
      productId: product.id,
      productName: product.name,
      quantity,
      unit: product.unit,
      productionDate: format(new Date(), "yyyy-MM-dd"),
      productionCost,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    });

    toast.success(`Production recorded — ${quantity} ${product.unit} added to stock`);
    setDialogOpen(false);
    setProductId("");
    setQuantity(0);
    setNotes("");
    setProductionCost(undefined);
    refresh();
  };

  const columns: Column<ProductionBatch>[] = [
    {
      key: "batch",
      header: "Batch #",
      sortValue: (b) => b.batchNumber,
      cell: (b) => <span className="font-mono text-sm">{b.batchNumber}</span>,
    },
    {
      key: "product",
      header: "Product",
      sortValue: (b) => b.productName,
      cell: (b) => b.productName,
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "right",
      sortValue: (b) => b.quantity,
      cell: (b) => <span className="font-medium">{b.quantity} {b.unit}</span>,
    },
    {
      key: "date",
      header: "Date",
      sortValue: (b) => b.productionDate,
      cell: (b) => format(parseISO(b.productionDate), "dd MMM yyyy"),
    },
    {
      key: "notes",
      header: "Notes",
      cell: (b) => <span className="text-muted-foreground">{b.notes || "—"}</span>,
    },
  ];

  const rowActions = [
    { label: "View", onClick: (b: ProductionBatch) => router.push(`/dashboard/production/${b.id}`) },
  ];

  if (!can("production.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Production Management"
        description={`${batches.length} production batches`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by batch number, product, notes..."
        onRefresh={refresh}
        filterPanel={
          <Select value={productFilter} onValueChange={setProductFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Product" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Products</SelectItem>
              {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        }
        primaryAction={
          canManage ? (
            <Button variant="toolbarPrimary" onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> New Batch</Button>
          ) : undefined
        }
      />

      <FilterBar
        className="mb-4"
        activeFilters={activeFilters}
        onRemoveFilter={() => setProductFilter("all")}
        onClearAll={() => { setProductFilter("all"); setSearch(""); }}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(b) => b.id}
        columnVisibilityKey="production"
        rowActions={rowActions}
        emptyIcon={Factory}
        emptyTitle="No production batches"
        emptyDescription="Record a production batch to add manufactured stock"
        emptyAction={canManage ? { label: "New Batch", onClick: () => setDialogOpen(true) } : undefined}
        onRowClick={(b) => router.push(`/dashboard/production/${b.id}`)}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record Production Batch</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <FormField label="Product" required>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Quantity Produced" required>
              <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
            </FormField>
            <FormField label="Production Cost (₹)" helper="Optional cost for this batch">
              <Input
                type="number"
                min={0}
                value={productionCost ?? ""}
                onChange={(e) => setProductionCost(e.target.value ? Number(e.target.value) : undefined)}
                placeholder="Optional"
              />
            </FormField>
            <FormField label="Notes">
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Batch notes..." />
            </FormField>
          </div>
          <Button onClick={handleSave} className="w-full" disabled={!canManage}>Save & Update Stock</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
