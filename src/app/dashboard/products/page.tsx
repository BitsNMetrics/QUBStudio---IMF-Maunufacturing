"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Package } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { CategoryPill, ActiveStatusPill, StockStatusPill } from "@/components/shared/value-pill";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getProducts, deleteProduct } from "@/lib/repositories";
import { exportToExcel } from "@/lib/services/exportService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { GstRate, Product } from "@/types";

const CATEGORIES = [
  "Fertilizers", "Seeds", "Pesticides", "Micronutrients",
  "Bio Products", "Organic", "Growth Promoters", "Equipment",
];
const GST_RATES: GstRate[] = [0, 5, 12, 18, 28];

type StockStatus = "all" | "in_stock" | "low_stock" | "out_of_stock";

function getStockStatus(p: Product): StockStatus {
  if (p.stockQty === 0) return "out_of_stock";
  if (p.stockQty <= p.lowStockThreshold) return "low_stock";
  return "in_stock";
}

export default function ProductsPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("products.manage");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [gstFilter, setGstFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockStatus>("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const products = useMemo(() => { void tick; return getProducts(); }, [tick]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        p.hsnCode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchCategory = categoryFilter === "all" || p.category === categoryFilter;
      const matchGst = gstFilter === "all" || p.gstRate === Number(gstFilter);
      const matchStock = stockFilter === "all" || getStockStatus(p) === stockFilter;
      const matchActive =
        activeFilter === "all" ||
        (activeFilter === "active" && p.isActive) ||
        (activeFilter === "inactive" && !p.isActive);
      return matchSearch && matchCategory && matchGst && matchStock && matchActive;
    });
  }, [products, search, categoryFilter, gstFilter, stockFilter, activeFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    if (categoryFilter !== "all") chips.push({ key: "category", label: "Category", value: categoryFilter });
    if (gstFilter !== "all") chips.push({ key: "gst", label: "GST", value: `${gstFilter}%` });
    if (stockFilter !== "all") {
      const labels: Record<StockStatus, string> = {
        all: "All", in_stock: "In Stock", low_stock: "Low Stock", out_of_stock: "Out of Stock",
      };
      chips.push({ key: "stock", label: "Stock", value: labels[stockFilter] });
    }
    if (activeFilter !== "all") {
      chips.push({ key: "active", label: "Status", value: activeFilter === "active" ? "Active" : "Inactive" });
    }
    return chips;
  }, [categoryFilter, gstFilter, stockFilter, activeFilter]);

  const handleRemoveFilter = (key: string) => {
    if (key === "category") setCategoryFilter("all");
    if (key === "gst") setGstFilter("all");
    if (key === "stock") setStockFilter("all");
    if (key === "active") setActiveFilter("all");
  };

  const handleClearAll = () => {
    setCategoryFilter("all");
    setGstFilter("all");
    setStockFilter("all");
    setActiveFilter("all");
    setSearch("");
  };

  const handleExport = () => {
    const data = filtered.map((p) => ({
      Name: p.name,
      HSN: p.hsnCode,
      Category: p.category,
      Unit: p.unit,
      "GST Rate": `${p.gstRate}%`,
      MRP: p.mrp,
      "Sale Price": p.salePrice,
      Stock: p.stockQty,
      "Low Stock Threshold": p.lowStockThreshold,
      Status: p.isActive ? "Active" : "Inactive",
    }));
    exportToExcel(data, `products_${new Date().toISOString().split("T")[0]}`, "Product Catalog");
    toast.success("Product catalog exported to Excel");
  };

  const handleDelete = () => {
    if (!deleteId) return;
    const result = deleteProduct(deleteId);
    if (!result.ok) {
      toast.error(result.error);
      setDeleteId(null);
      return;
    }
    toast.success("Product deleted");
    setDeleteId(null);
    refresh();
  };

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Product",
      sortValue: (p) => p.name,
      cell: (p) => (
        <div>
          <p className="font-medium">{p.name}</p>
          <p className="text-xs text-muted-foreground font-mono">{p.hsnCode}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortValue: (p) => p.category,
      cell: (p) => <CategoryPill value={p.category} />,
    },
    {
      key: "gst",
      header: "GST",
      sortValue: (p) => p.gstRate,
      cell: (p) => <span>{p.gstRate}%</span>,
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      sortValue: (p) => p.salePrice,
      cell: (p) => (
        <div className="text-right text-sm">
          <p className="font-medium">{formatCurrency(p.salePrice)}</p>
          <p className="text-xs text-muted-foreground">MRP {formatCurrency(p.mrp)}</p>
        </div>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      align: "right",
      sortValue: (p) => p.stockQty,
      cell: (p) => (
        <div className="text-right flex flex-col items-end gap-1">
          <span className="font-medium text-xs">{p.stockQty} {p.unit}</span>
          <StockStatusPill qty={p.stockQty} threshold={p.lowStockThreshold} />
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (p) => (p.isActive ? 1 : 0),
      cell: (p) => <ActiveStatusPill active={p.isActive} />,
    },
  ];

  const rowActions = [
    { label: "View", onClick: (p: Product) => router.push(`/dashboard/products/${p.id}`) },
    ...(canManage ? [
      { label: "Edit", onClick: (p: Product) => router.push(`/dashboard/products/${p.id}/edit`) },
      { label: "Delete", onClick: (p: Product) => setDeleteId(p.id), destructive: true },
    ] : []),
  ];

  return (
    <div>
      <PageToolbar
        title="Product Catalog"
        description={`${products.length} products in catalog`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, HSN, category..."
        onRefresh={refresh}
        onExport={handleExport}
        exportLabel="Export Catalog"
        filterPanel={
          <>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={gstFilter} onValueChange={setGstFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="GST" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All GST</SelectItem>
                {GST_RATES.map((r) => <SelectItem key={r} value={String(r)}>{r}%</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as StockStatus)}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Stock" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stock</SelectItem>
                <SelectItem value="in_stock">In Stock</SelectItem>
                <SelectItem value="low_stock">Low Stock</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
              </SelectContent>
            </Select>
            <Select value={activeFilter} onValueChange={setActiveFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
        primaryAction={
          canManage ? (
            <Link href="/dashboard/products/new">
              <Button variant="toolbarPrimary"><Plus className="h-4 w-4" /> Add Product</Button>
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
        keyExtractor={(p) => p.id}
        columnVisibilityKey="products"
        rowActions={rowActions}
        emptyIcon={Package}
        emptyTitle="No products found"
        emptyDescription="Try adjusting your filters or add a new product"
        emptyAction={canManage ? { label: "Add Product", onClick: () => router.push("/dashboard/products/new") } : undefined}
        onRowClick={(p) => router.push(`/dashboard/products/${p.id}`)}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Product"
        description="This will permanently remove the product from the catalog. Existing invoices referencing this product will remain."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
