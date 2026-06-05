"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { Plus, Trash2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { FormField } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PurchaseStatusPill } from "@/components/shared/value-pill";
import {
  getPurchases, getSuppliers, getProducts, savePurchase, getNextPurchaseNumber,
} from "@/lib/repositories";
import { formatCurrency, generateId } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Purchase, PurchaseItem } from "@/types";

interface LineDraft {
  productId: string;
  quantity: number;
  rate: number;
}

export default function PurchasesPage() {
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("purchases.manage");

  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineDraft[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [rate, setRate] = useState(0);

  const purchases = useMemo(() => { void tick; return getPurchases(); }, [tick]);
  const suppliers = useMemo(() => { void tick; return getSuppliers(); }, [tick]);
  const products = useMemo(() => { void tick; return getProducts().filter((p) => p.isActive); }, [tick]);

  const filtered = useMemo(() => {
    return purchases.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        p.purchaseNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        p.items.some((i) => i.productName.toLowerCase().includes(q));
      const matchSupplier = supplierFilter === "all" || p.supplierId === supplierFilter;
      return matchSearch && matchSupplier;
    });
  }, [purchases, search, supplierFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    if (supplierFilter === "all") return [];
    const supplier = suppliers.find((s) => s.id === supplierFilter);
    return [{ key: "supplier", label: "Supplier", value: supplier?.name || supplierFilter }];
  }, [supplierFilter, suppliers]);

  const openCreate = () => {
    setSupplierId("");
    setPurchaseDate(format(new Date(), "yyyy-MM-dd"));
    setNotes("");
    setLineItems([]);
    setSelectedProduct("");
    setQuantity(1);
    setRate(0);
    setDialogOpen(true);
  };

  const onProductSelect = (productId: string) => {
    setSelectedProduct(productId);
    const product = products.find((p) => p.id === productId);
    if (product) setRate(product.salePrice);
  };

  const addLineItem = () => {
    const product = products.find((p) => p.id === selectedProduct);
    if (!product || quantity <= 0 || rate <= 0) {
      toast.error("Select product with valid quantity and rate");
      return;
    }
    setLineItems([...lineItems, { productId: product.id, quantity, rate }]);
    setSelectedProduct("");
    setQuantity(1);
    setRate(0);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const grandTotal = lineItems.reduce((sum, item) => sum + item.quantity * item.rate, 0);

  const handleSave = () => {
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) { toast.error("Select a supplier"); return; }
    if (lineItems.length === 0) { toast.error("Add at least one line item"); return; }

    const items: PurchaseItem[] = lineItems.map((li) => {
      const product = products.find((p) => p.id === li.productId)!;
      return {
        productId: product.id,
        productName: product.name,
        quantity: li.quantity,
        rate: li.rate,
        total: li.quantity * li.rate,
      };
    });

    const purchase: Purchase = {
      id: generateId(),
      purchaseNumber: getNextPurchaseNumber(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      purchaseDate,
      items,
      grandTotal,
      notes: notes.trim() || undefined,
      status: "ordered",
      createdAt: new Date().toISOString(),
    };

    const result = savePurchase(purchase, false);
    if (!result.ok) { toast.error(result.error); return; }
    toast.success("Purchase order created — receive GRN from detail page");
    setDialogOpen(false);
    refresh();
  };

  const columns: Column<Purchase>[] = [
    {
      key: "number",
      header: "PO #",
      sortValue: (p) => p.purchaseNumber,
      cell: (p) => <span className="font-mono text-sm">{p.purchaseNumber}</span>,
    },
    {
      key: "supplier",
      header: "Supplier",
      sortValue: (p) => p.supplierName,
      cell: (p) => p.supplierName,
    },
    {
      key: "date",
      header: "Date",
      sortValue: (p) => p.purchaseDate,
      cell: (p) => format(parseISO(p.purchaseDate), "dd MMM yyyy"),
    },
    {
      key: "items",
      header: "Items",
      cell: (p) => (
        <span className="text-muted-foreground">
          {p.items.length} item{p.items.length !== 1 ? "s" : ""}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortValue: (p) => p.grandTotal,
      cell: (p) => <span className="font-medium">{formatCurrency(p.grandTotal)}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      cell: (p) => <PurchaseStatusPill status={p.status || "received"} />,
    },
  ];

  const rowActions = [
    { label: "View", onClick: (p: Purchase) => router.push(`/dashboard/purchases/${p.id}`) },
  ];

  if (!can("purchases.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Purchase Management"
        description={`${purchases.length} purchase orders`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by PO number, supplier, product..."
        onRefresh={refresh}
        filterPanel={
          <Select value={supplierFilter} onValueChange={setSupplierFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Supplier" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Suppliers</SelectItem>
              {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        }
        actions={
          <Link href="/dashboard/suppliers">
            <Button variant="outline" size="sm">Suppliers</Button>
          </Link>
        }
        primaryAction={
          canManage ? (
            <Button variant="toolbarPrimary" onClick={openCreate}><Plus className="h-4 w-4" /> New Purchase</Button>
          ) : undefined
        }
      />

      <FilterBar
        className="mb-4"
        activeFilters={activeFilters}
        onRemoveFilter={() => setSupplierFilter("all")}
        onClearAll={() => { setSupplierFilter("all"); setSearch(""); }}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(p) => p.id}
        columnVisibilityKey="purchases"
        rowActions={rowActions}
        emptyIcon={ShoppingCart}
        emptyTitle="No purchases found"
        emptyDescription="Record a purchase to stock in products from suppliers"
        emptyAction={canManage ? { label: "New Purchase", onClick: openCreate } : undefined}
        onRowClick={(p) => router.push(`/dashboard/purchases/${p.id}`)}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Record Purchase</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Supplier" required>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Purchase Date">
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
              </FormField>
            </div>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Line Items</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 md:grid-cols-4">
                  <Select value={selectedProduct} onValueChange={onProductSelect}>
                    <SelectTrigger><SelectValue placeholder="Product" /></SelectTrigger>
                    <SelectContent>
                      {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input type="number" min={1} placeholder="Qty" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
                  <Input type="number" min={0} placeholder="Rate" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
                  <Button variant="outline" onClick={addLineItem}>Add</Button>
                </div>

                {lineItems.length > 0 && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-1">Product</th>
                        <th className="py-1 text-right">Qty</th>
                        <th className="py-1 text-right">Rate</th>
                        <th className="py-1 text-right">Total</th>
                        <th className="py-1" />
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((li, i) => {
                        const product = products.find((p) => p.id === li.productId);
                        return (
                          <tr key={i} className="border-b">
                            <td className="py-2">{product?.name}</td>
                            <td className="py-2 text-right">{li.quantity}</td>
                            <td className="py-2 text-right">{formatCurrency(li.rate)}</td>
                            <td className="py-2 text-right font-medium">{formatCurrency(li.quantity * li.rate)}</td>
                            <td className="py-2 text-right">
                              <Button variant="ghost" size="icon" onClick={() => removeLineItem(i)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3} className="py-2 text-right font-medium">Grand Total</td>
                        <td className="py-2 text-right font-bold">{formatCurrency(grandTotal)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                )}
              </CardContent>
            </Card>

            <FormField label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional notes..." />
            </FormField>

            <Button onClick={handleSave} className="w-full" disabled={!canManage}>
              Save Purchase & Stock In
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
