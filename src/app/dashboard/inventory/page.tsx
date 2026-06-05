"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { AlertTriangle, Warehouse, SlidersHorizontal } from "lucide-react";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryPill, StockStatusPill, MovementTypePill } from "@/components/shared/value-pill";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getProducts, getStockMovements } from "@/lib/repositories";
import { getInventoryValuation } from "@/lib/services/stockService";
import { exportToExcel } from "@/lib/services/exportService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Product, StockMovement, StockMovementType } from "@/types";

const CATEGORIES = [
  "Fertilizers", "Seeds", "Pesticides", "Micronutrients",
  "Bio Products", "Organic", "Growth Promoters", "Equipment",
];

const MOVEMENT_TYPES: StockMovementType[] = ["in", "out", "production", "sale", "adjustment"];

type StockFilter = "all" | "ok" | "low" | "out";

export default function InventoryPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("inventory.manage");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [movementSearch, setMovementSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("levels");

  const products = useMemo(() => { void tick; return getProducts(); }, [tick]);
  const movements = useMemo(() => {
    void tick;
    return getStockMovements().sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
  }, [tick]);

  const lowStock = products.filter((p) => p.stockQty <= p.lowStockThreshold && p.stockQty > 0);
  const outOfStock = products.filter((p) => p.stockQty === 0);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch = p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      const matchCategory = categoryFilter === "all" || p.category === categoryFilter;
      const matchStock =
        stockFilter === "all" ||
        (stockFilter === "ok" && p.stockQty > p.lowStockThreshold) ||
        (stockFilter === "low" && p.stockQty <= p.lowStockThreshold && p.stockQty > 0) ||
        (stockFilter === "out" && p.stockQty === 0);
      return matchSearch && matchCategory && matchStock;
    });
  }, [products, search, categoryFilter, stockFilter]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const q = movementSearch.toLowerCase();
      const matchSearch =
        m.productName.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        (m.notes?.toLowerCase().includes(q) ?? false);
      const matchType = typeFilter === "all" || m.type === typeFilter;
      const matchProduct = productFilter === "all" || m.productId === productFilter;
      return matchSearch && matchType && matchProduct;
    });
  }, [movements, movementSearch, typeFilter, productFilter]);

  const valuation = useMemo(() => getInventoryValuation(products), [products]);

  const reconciliation = useMemo(() => {
    return products.map((p) => {
      const netMovement = movements
        .filter((m) => m.productId === p.id)
        .reduce((sum, m) => sum + m.quantity, 0);
      return {
        product: p,
        recorded: p.stockQty,
        fromMovements: netMovement,
        variance: p.stockQty - netMovement,
      };
    }).filter((r) => Math.abs(r.variance) > 0.01);
  }, [products, movements]);

  const stockActiveFilters: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    if (categoryFilter !== "all") chips.push({ key: "category", label: "Category", value: categoryFilter });
    if (stockFilter !== "all") {
      const labels: Record<StockFilter, string> = { all: "All", ok: "OK", low: "Low Stock", out: "Out of Stock" };
      chips.push({ key: "stock", label: "Stock", value: labels[stockFilter] });
    }
    return chips;
  }, [categoryFilter, stockFilter]);

  const movementActiveFilters: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    if (typeFilter !== "all") chips.push({ key: "type", label: "Type", value: typeFilter });
    if (productFilter !== "all") {
      const product = products.find((p) => p.id === productFilter);
      chips.push({ key: "product", label: "Product", value: product?.name || productFilter });
    }
    return chips;
  }, [typeFilter, productFilter, products]);

  const productColumns: Column<Product>[] = [
    {
      key: "name",
      header: "Product",
      sortValue: (p) => p.name,
      cell: (p) => <span className="font-medium">{p.name}</span>,
    },
    {
      key: "category",
      header: "Category",
      sortValue: (p) => p.category,
      cell: (p) => <CategoryPill value={p.category} />,
    },
    {
      key: "stock",
      header: "Stock",
      align: "right",
      sortValue: (p) => p.stockQty,
      cell: (p) => (
        <span className={p.stockQty <= p.lowStockThreshold ? "font-medium text-destructive" : "font-medium"}>
          {p.stockQty} {p.unit}
        </span>
      ),
    },
    {
      key: "threshold",
      header: "Threshold",
      align: "right",
      sortValue: (p) => p.lowStockThreshold,
      cell: (p) => <span className="text-muted-foreground">{p.lowStockThreshold}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      cell: (p) => <StockStatusPill qty={p.stockQty} threshold={p.lowStockThreshold} />,
    },
  ];

  const movementColumns: Column<StockMovement>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (m) => m.date,
      cell: (m) => format(parseISO(m.date), "dd MMM yyyy"),
    },
    {
      key: "product",
      header: "Product",
      sortValue: (m) => m.productName,
      cell: (m) => (
        <Link href={`/dashboard/products/${m.productId}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
          {m.productName}
        </Link>
      ),
    },
    {
      key: "type",
      header: "Type",
      sortValue: (m) => m.type,
      cell: (m) => <MovementTypePill type={m.type} />,
    },
    {
      key: "quantity",
      header: "Qty",
      align: "right",
      sortValue: (m) => m.quantity,
      cell: (m) => (
        <span className={`font-medium ${m.quantity < 0 ? "text-destructive" : "text-primary"}`}>
          {m.quantity > 0 ? "+" : ""}{m.quantity}
        </span>
      ),
    },
    {
      key: "reference",
      header: "Reference",
      cell: (m) => <span className="font-mono text-xs">{m.reference}</span>,
    },
    {
      key: "notes",
      header: "Notes",
      cell: (m) => <span className="text-muted-foreground">{m.notes || "—"}</span>,
    },
  ];

  if (!can("inventory.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Stock & Inventory"
        description="Real-time stock levels and movement history"
        search={activeTab === "levels" ? search : movementSearch}
        onSearchChange={activeTab === "levels" ? setSearch : setMovementSearch}
        searchPlaceholder={activeTab === "levels" ? "Search products..." : "Search movements by product, reference..."}
        onRefresh={refresh}
        filterPanel={
          activeTab === "levels" ? (
            <>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as StockFilter)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Stock Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stock</SelectItem>
                  <SelectItem value="ok">OK</SelectItem>
                  <SelectItem value="low">Low Stock</SelectItem>
                  <SelectItem value="out">Out of Stock</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : (
            <>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {MOVEMENT_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={productFilter} onValueChange={setProductFilter}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Product" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Products</SelectItem>
                  {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </>
          )
        }
        primaryAction={
          canManage ? (
            <Link href="/dashboard/inventory/adjustments">
              <Button variant="toolbarPrimary"><SlidersHorizontal className="h-4 w-4" /> Stock Adjustment</Button>
            </Link>
          ) : undefined
        }
      />

      {(lowStock.length > 0 || outOfStock.length > 0) && (
        <Card className="mb-4 border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <p className="text-sm font-medium">
              {lowStock.length > 0 && `${lowStock.length} products below low-stock threshold`}
              {lowStock.length > 0 && outOfStock.length > 0 && " · "}
              {outOfStock.length > 0 && `${outOfStock.length} products out of stock`}
            </p>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="levels">Stock Levels ({products.length})</TabsTrigger>
          <TabsTrigger value="movements">Movements ({movements.length})</TabsTrigger>
          <TabsTrigger value="valuation">Valuation</TabsTrigger>
          <TabsTrigger value="reconciliation">Reconciliation</TabsTrigger>
        </TabsList>

        <TabsContent value="levels" className="mt-4">
          <FilterBar
            className="mb-4"
            activeFilters={stockActiveFilters}
            onRemoveFilter={(key) => {
              if (key === "category") setCategoryFilter("all");
              if (key === "stock") setStockFilter("all");
            }}
            onClearAll={() => { setCategoryFilter("all"); setStockFilter("all"); setSearch(""); }}
          />

          <DataTable
            data={filteredProducts}
            columns={productColumns}
            keyExtractor={(p) => p.id}
            emptyIcon={Warehouse}
            emptyTitle="No products match filters"
            emptyDescription="Adjust filters to see stock levels"
            onRowClick={(p) => router.push(`/dashboard/products/${p.id}`)}
          />
        </TabsContent>

        <TabsContent value="movements" className="mt-4">
          <FilterBar
            className="mb-4"
            activeFilters={movementActiveFilters}
            onRemoveFilter={(key) => {
              if (key === "type") setTypeFilter("all");
              if (key === "product") setProductFilter("all");
            }}
            onClearAll={() => { setTypeFilter("all"); setProductFilter("all"); setMovementSearch(""); }}
          />

          <DataTable
            data={filteredMovements}
            columns={movementColumns}
            keyExtractor={(m) => m.id}
            emptyTitle="No movements found"
            emptyDescription="Stock changes from purchases, sales, and adjustments appear here"
          />
        </TabsContent>

        <TabsContent value="valuation" className="mt-4 space-y-4">
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Inventory Value (at sale price)</p>
                <p className="text-2xl font-bold">{formatCurrency(valuation.total)}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportToExcel(
                    valuation.items.map((i) => ({ Product: i.name, Qty: i.qty, Value: i.value })),
                    `inventory_valuation_${new Date().toISOString().split("T")[0]}`,
                    "Valuation"
                  );
                }}
              >
                Export
              </Button>
            </CardContent>
          </Card>
          <DataTable
            data={valuation.items}
            columns={[
              { key: "name", header: "Product", cell: (i) => i.name },
              { key: "qty", header: "Qty", align: "right", cell: (i) => i.qty },
              { key: "value", header: "Value", align: "right", cell: (i) => formatCurrency(i.value) },
            ]}
            keyExtractor={(i) => i.name}
          />
        </TabsContent>

        <TabsContent value="reconciliation" className="mt-4">
          {reconciliation.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Stock levels match movement history</p>
          ) : (
            <DataTable
              data={reconciliation}
              columns={[
                { key: "product", header: "Product", cell: (r) => r.product.name },
                { key: "recorded", header: "Recorded Qty", align: "right", cell: (r) => r.recorded },
                { key: "movements", header: "From Movements", align: "right", cell: (r) => r.fromMovements },
                { key: "variance", header: "Variance", align: "right", cell: (r) => (
                  <span className={r.variance !== 0 ? "font-medium text-destructive" : ""}>{r.variance}</span>
                ) },
              ]}
              keyExtractor={(r) => r.product.id}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
