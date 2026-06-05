"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getProductionBatchById, getStockMovements, deleteProductionBatch } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import { useAuthStore } from "@/stores/authStore";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

export default function ProductionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { tick, refresh } = useDataRefresh();
  const { can } = usePermission();
  const session = useAuthStore((s) => s.session);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { batch, movement } = useMemo(() => {
    void tick;
    const b = getProductionBatchById(id);
    const movements = getStockMovements();
    const m = b ? movements.find((mv) => mv.reference === b.batchNumber && mv.type === "production") : undefined;
    return { batch: b, movement: m };
  }, [id, tick]);

  if (!can("production.view")) return <AccessDenied />;
  if (!batch) {
    return <div className="py-16 text-center text-muted-foreground">Production batch not found</div>;
  }

  return (
    <div>
      <Link href="/dashboard/production">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Production
        </Button>
      </Link>

      <PageHeader
        title={batch.batchNumber}
        description={`${batch.productName} · ${format(parseISO(batch.productionDate), "dd MMM yyyy")}`}
      />

      <div className="mb-4 flex items-center gap-2">
        <Link href={`/dashboard/products/${batch.productId}`}>
          <Badge variant="outline" className="hover:bg-muted cursor-pointer">{batch.productName}</Badge>
        </Link>
        {can("production.manage") && (
          <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="mr-1 h-4 w-4" /> Delete Batch
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Quantity Produced</p>
            <p className="text-2xl font-bold">{batch.quantity} {batch.unit}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Production Cost</p>
            <p className="text-2xl font-bold">
              {batch.productionCost != null ? formatCurrency(batch.productionCost) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Recorded</p>
            <p className="text-2xl font-bold">{format(parseISO(batch.createdAt), "dd MMM yyyy")}</p>
          </CardContent>
        </Card>
      </div>

      {batch.notes && (
        <Card className="mt-4">
          <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">{batch.notes}</p></CardContent>
        </Card>
      )}

      {movement && (
        <Card className="mt-4">
          <CardHeader><CardTitle className="text-base">Stock Movement</CardTitle></CardHeader>
          <CardContent className="grid gap-2 text-sm md:grid-cols-2">
            <div><span className="text-muted-foreground">Type:</span> <span className="capitalize">{movement.type}</span></div>
            <div><span className="text-muted-foreground">Quantity:</span> +{movement.quantity} {batch.unit}</div>
            <div><span className="text-muted-foreground">Date:</span> {format(parseISO(movement.date), "dd MMM yyyy")}</div>
            <div><span className="text-muted-foreground">Reference:</span> <span className="font-mono">{movement.reference}</span></div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete production batch?"
        description="This reverses the stock added by this batch."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          const result = deleteProductionBatch(id, session?.userId || "", session?.name || "System");
          if (!result.ok) { toast.error(result.error); return; }
          toast.success("Production batch deleted");
          refresh();
          window.location.href = "/dashboard/production";
        }}
      />
    </div>
  );
}
