"use client";

import { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Download, Printer, Truck, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ValuePill } from "@/components/shared/value-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getChallanById, getDealerById, getCompanySettings, saveChallan, logActivity,
} from "@/lib/repositories";
import { downloadChallanPDF } from "@/components/pdf/challan-pdf";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import type { ChallanStatus } from "@/types";

const statusVariant: Record<ChallanStatus, "neutral" | "info" | "success"> = {
  draft: "neutral",
  dispatched: "info",
  delivered: "success",
};

export default function ChallanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { refresh, tick } = useDataRefresh();
  const { can, session } = usePermission();
  const canEdit = can("invoices.edit");

  const challan = useMemo(() => { void tick; return getChallanById(id); }, [id, tick]);
  const dealer = challan ? getDealerById(challan.dealerId) : undefined;
  const company = getCompanySettings();

  const [updating, setUpdating] = useState(false);

  if (!challan || !dealer) {
    return <div className="py-16 text-center text-muted-foreground">Delivery challan not found</div>;
  }

  const totalQty = challan.lineItems.reduce((s, li) => s + li.quantity, 0);

  const handleDownload = async () => {
    try {
      await downloadChallanPDF(challan, dealer, company);
      toast.success("PDF downloaded");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  const updateStatus = (status: ChallanStatus, action: string) => {
    if (updating) return;
    setUpdating(true);
    const updated = {
      ...challan,
      status,
      updatedAt: new Date().toISOString(),
    };
    saveChallan(updated);
    logActivity("challan", challan.id, action, session?.userId || "", session?.name || "System");
    toast.success(`Challan marked as ${status}`);
    refresh();
    setUpdating(false);
  };

  const handleDispatch = () => {
    if (challan.status !== "draft") return;
    updateStatus("dispatched", "dispatched");
  };

  const handleDeliver = () => {
    if (challan.status !== "dispatched") return;
    updateStatus("delivered", "delivered");
  };

  return (
    <div>
      <div className="no-print">
        <Link href="/dashboard/challans">
          <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back to Challans</Button>
        </Link>

        <PageHeader title={challan.challanNumber} description={challan.dealerName}>
          <Button variant="outline" onClick={handleDownload}><Download className="h-4 w-4" /> Download PDF</Button>
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          {canEdit && challan.status === "draft" && (
            <Button onClick={handleDispatch} disabled={updating}>
              <Truck className="h-4 w-4" /> Mark Dispatched
            </Button>
          )}
          {canEdit && challan.status === "dispatched" && (
            <Button onClick={handleDeliver} disabled={updating}>
              <PackageCheck className="h-4 w-4" /> Mark Delivered
            </Button>
          )}
        </PageHeader>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <ValuePill variant={statusVariant[challan.status]} className="capitalize">
          {challan.status}
        </ValuePill>
        <span className="text-sm text-muted-foreground">
          {format(parseISO(challan.challanDate), "dd MMM yyyy")}
        </span>
        {challan.linkedInvoiceNumber && (
          <Link href={`/dashboard/invoices/${challan.linkedInvoiceId}`} className="text-sm text-primary hover:underline">
            Ref: {challan.linkedInvoiceNumber}
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Deliver To</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{dealer.name}</p>
            <p>{dealer.address}, {dealer.city}, {dealer.state} - {dealer.pincode}</p>
            <p>GSTIN: {dealer.gstin}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Summary</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Line Items</span><span>{challan.lineItems.length}</span></div>
            <div className="flex justify-between"><span>Total Quantity</span><span>{totalQty}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Created</span><span>{format(parseISO(challan.createdAt), "dd MMM yyyy")}</span></div>
          </CardContent>
        </Card>
      </div>

      {challan.notes && (
        <Card className="mt-4">
          <CardContent className="p-4 text-sm"><strong>Notes:</strong> {challan.notes}</CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Items</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left">#</th>
                <th className="px-4 py-2 text-left">Product</th>
                <th className="px-4 py-2 text-left">HSN</th>
                <th className="px-4 py-2 text-right">Qty</th>
                <th className="px-4 py-2 text-left">Unit</th>
              </tr>
            </thead>
            <tbody>
              {challan.lineItems.map((item, i) => (
                <tr key={item.id} className="border-b">
                  <td className="px-4 py-2">{i + 1}</td>
                  <td className="px-4 py-2">{item.productName}</td>
                  <td className="px-4 py-2 font-mono text-xs">{item.hsnCode}</td>
                  <td className="px-4 py-2 text-right">{item.quantity}</td>
                  <td className="px-4 py-2">{item.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-muted-foreground">
        Delivery challans are for logistics tracking only and do not affect stock, GST, or dealer ledger balances.
      </p>
    </div>
  );
}
