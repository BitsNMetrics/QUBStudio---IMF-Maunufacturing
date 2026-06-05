"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Pencil, FileText } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getProductById, getStockMovements, getInvoices } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Invoice, StockMovement } from "@/types";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("products.manage");

  const { product, movements, sales } = useMemo(() => {
    void tick;
    const p = getProductById(id);
    const allMovements = getStockMovements().filter((m) => m.productId === id);
    const allInvoices = getInvoices();
    const productSales = allInvoices
      .filter((inv) => inv.status !== "draft" && inv.status !== "void" && inv.lineItems.some((li) => li.productId === id))
      .map((inv) => {
        const items = inv.lineItems.filter((li) => li.productId === id);
        const qty = items.reduce((s, li) => s + li.quantity, 0);
        const total = items.reduce((s, li) => s + li.total, 0);
        return { invoice: inv, qty, total };
      })
      .sort((a, b) => parseISO(b.invoice.invoiceDate).getTime() - parseISO(a.invoice.invoiceDate).getTime());
    return {
      product: p,
      movements: allMovements.sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime()),
      sales: productSales,
    };
  }, [id, tick]);

  if (!product) {
    return <div className="py-16 text-center text-muted-foreground">Product not found</div>;
  }

  const isLowStock = product.stockQty <= product.lowStockThreshold;

  const movementColumns: Column<StockMovement>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (m) => m.date,
      cell: (m) => format(parseISO(m.date), "dd MMM yyyy"),
    },
    {
      key: "type",
      header: "Type",
      sortValue: (m) => m.type,
      cell: (m) => <Badge variant="outline" className="capitalize">{m.type}</Badge>,
    },
    {
      key: "quantity",
      header: "Qty",
      align: "right",
      sortValue: (m) => m.quantity,
      cell: (m) => (
        <span className={m.quantity < 0 ? "text-destructive font-medium" : "text-primary font-medium"}>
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

  type SaleRow = { invoice: Invoice; qty: number; total: number };

  const salesColumns: Column<SaleRow>[] = [
    {
      key: "invoice",
      header: "Invoice",
      sortValue: (s) => s.invoice.invoiceNumber,
      cell: (s) => (
        <Link href={`/dashboard/invoices/${s.invoice.id}`} className="font-mono text-sm hover:underline">
          {s.invoice.invoiceNumber}
        </Link>
      ),
    },
    {
      key: "dealer",
      header: "Dealer",
      sortValue: (s) => s.invoice.dealerName,
      cell: (s) => s.invoice.dealerName,
    },
    {
      key: "date",
      header: "Date",
      sortValue: (s) => s.invoice.invoiceDate,
      cell: (s) => format(parseISO(s.invoice.invoiceDate), "dd MMM yyyy"),
    },
    {
      key: "qty",
      header: "Qty Sold",
      align: "right",
      sortValue: (s) => s.qty,
      cell: (s) => <span>{s.qty} {product.unit}</span>,
    },
    {
      key: "total",
      header: "Amount",
      align: "right",
      sortValue: (s) => s.total,
      cell: (s) => formatCurrency(s.total),
    },
  ];

  return (
    <div>
      <Link href="/dashboard/products">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Products
        </Button>
      </Link>

      <PageHeader title={product.name} description={`${product.category} · HSN ${product.hsnCode}`}>
        {canManage && (
          <Link href={`/dashboard/products/${product.id}/edit`}>
            <Button variant="outline"><Pencil className="h-4 w-4" /> Edit</Button>
          </Link>
        )}
        <Link href="/dashboard/inventory">
          <Button variant="outline"><FileText className="h-4 w-4" /> Inventory</Button>
        </Link>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge variant={product.isActive ? "success" : "secondary"}>
          {product.isActive ? "Active" : "Inactive"}
        </Badge>
        <Badge variant="outline">{product.gstRate}% GST</Badge>
        {isLowStock && <Badge variant="destructive">Low Stock</Badge>}
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Current Stock</p>
            <p className={`text-2xl font-bold ${isLowStock ? "text-destructive" : ""}`}>
              {product.stockQty} {product.unit}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Sale Price</p>
            <p className="text-2xl font-bold">{formatCurrency(product.salePrice)}</p>
            <p className="text-xs text-muted-foreground">MRP {formatCurrency(product.mrp)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Low Stock Threshold</p>
            <p className="text-2xl font-bold">{product.lowStockThreshold} {product.unit}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Sales</p>
            <p className="text-2xl font-bold">{sales.length} invoices</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="movements">
        <TabsList>
          <TabsTrigger value="movements">Stock History ({movements.length})</TabsTrigger>
          <TabsTrigger value="sales">Invoice Sales ({sales.length})</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
        </TabsList>

        <TabsContent value="movements" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Stock Movement History</CardTitle></CardHeader>
            <CardContent className="p-0">
              <DataTable
                data={movements}
                columns={movementColumns}
                keyExtractor={(m) => m.id}
                emptyTitle="No stock movements"
                emptyDescription="Stock changes from purchases, sales, and adjustments will appear here"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sales" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Linked Invoice Sales</CardTitle></CardHeader>
            <CardContent className="p-0">
              <DataTable
                data={sales}
                columns={salesColumns}
                keyExtractor={(s) => s.invoice.id}
                emptyTitle="No sales recorded"
                emptyDescription="Invoices containing this product will appear here"
                onRowClick={(s) => router.push(`/dashboard/invoices/${s.invoice.id}`)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="details" className="mt-4">
          <Card>
            <CardContent className="grid gap-4 p-6 md:grid-cols-2">
              <div><p className="text-sm text-muted-foreground">HSN Code</p><p className="font-mono">{product.hsnCode}</p></div>
              <div><p className="text-sm text-muted-foreground">Unit</p><p>{product.unit}</p></div>
              <div><p className="text-sm text-muted-foreground">Category</p><p>{product.category}</p></div>
              <div><p className="text-sm text-muted-foreground">GST Rate</p><p>{product.gstRate}%</p></div>
              <div><p className="text-sm text-muted-foreground">Created</p><p>{format(parseISO(product.createdAt), "dd MMM yyyy")}</p></div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
