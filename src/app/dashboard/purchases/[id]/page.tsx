"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, PackageCheck, Ban } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PurchaseStatusPill } from "@/components/shared/value-pill";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  getPurchaseById, receivePurchase, voidPurchase, logActivity,
} from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import { useAuthStore } from "@/stores/authStore";
import { AccessDenied } from "@/components/shared/access-denied";
import type { PurchaseItem } from "@/types";

export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const session = useAuthStore((s) => s.session);
  const [confirmVoid, setConfirmVoid] = useState(false);

  const purchase = useMemo(() => { void tick; return getPurchaseById(id); }, [id, tick]);

  if (!can("purchases.view")) return <AccessDenied />;
  if (!purchase) {
    return <div className="py-16 text-center text-muted-foreground">Purchase not found</div>;
  }

  const handleReceive = () => {
    const result = receivePurchase(id);
    if (!result.ok) { toast.error(result.error); return; }
    logActivity("purchase", id, "received", session?.userId || "", session?.name || "System", "GRN received");
    toast.success("Purchase marked as received — stock updated");
    refresh();
  };

  const handleVoid = () => {
    const result = voidPurchase(id, session?.userId || "", session?.name || "System");
    if (!result.ok) { toast.error(result.error); return; }
    toast.success("Purchase voided — stock reversed");
    setConfirmVoid(false);
    refresh();
  };

  const columns: Column<PurchaseItem>[] = [
    {
      key: "product",
      header: "Product",
      cell: (item) => (
        <div>
          <p className="font-medium">{item.productName}</p>
          {item.productId && (
            <Link href={`/dashboard/products/${item.productId}`} className="text-xs text-muted-foreground hover:underline">
              View product
            </Link>
          )}
        </div>
      ),
    },
    { key: "quantity", header: "Quantity", align: "right", sortValue: (item) => item.quantity, cell: (item) => item.quantity },
    { key: "rate", header: "Rate", align: "right", sortValue: (item) => item.rate, cell: (item) => formatCurrency(item.rate) },
    { key: "total", header: "Total", align: "right", sortValue: (item) => item.total, cell: (item) => <span className="font-medium">{formatCurrency(item.total)}</span> },
  ];

  return (
    <div>
      <Link href="/dashboard/purchases">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Purchases
        </Button>
      </Link>

      <PageHeader
        title={purchase.purchaseNumber}
        description={`${purchase.supplierName} · ${format(parseISO(purchase.purchaseDate), "dd MMM yyyy")}`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PurchaseStatusPill status={purchase.status} />
        <Link href={`/dashboard/suppliers/${purchase.supplierId}`}>
          <Badge variant="outline" className="hover:bg-muted cursor-pointer">{purchase.supplierName}</Badge>
        </Link>
        {can("purchases.manage") && purchase.status === "ordered" && (
          <Button size="sm" onClick={handleReceive}>
            <PackageCheck className="mr-1 h-4 w-4" /> Receive GRN
          </Button>
        )}
        {can("purchases.manage") && purchase.status === "received" && (
          <Button size="sm" variant="destructive" onClick={() => setConfirmVoid(true)}>
            <Ban className="mr-1 h-4 w-4" /> Void PO
          </Button>
        )}
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Grand Total</p><p className="text-2xl font-bold">{formatCurrency(purchase.grandTotal)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Line Items</p><p className="text-2xl font-bold">{purchase.items.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Recorded</p><p className="text-2xl font-bold">{format(parseISO(purchase.createdAt), "dd MMM yyyy")}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Purchase Items</CardTitle></CardHeader>
        <CardContent className="p-0">
          <DataTable data={purchase.items} columns={columns} keyExtractor={(item) => `${item.productId || item.productName}-${item.quantity}-${item.rate}`} />
        </CardContent>
      </Card>

      {purchase.notes && (
        <Card className="mt-4">
          <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">{purchase.notes}</p></CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmVoid}
        onOpenChange={setConfirmVoid}
        title="Void purchase order?"
        description="This will reverse stock received from this PO. This action cannot be undone."
        confirmLabel="Void PO"
        variant="destructive"
        onConfirm={handleVoid}
      />
    </div>
  );
}
