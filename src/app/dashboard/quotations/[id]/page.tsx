"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Download, FileText, CheckCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ValuePill } from "@/components/shared/value-pill";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getQuotationById, getDealerById, getCompanySettings, saveQuotation,
  convertQuotationToInvoice, logActivity,
} from "@/lib/repositories";
import { downloadQuotationPDF } from "@/components/pdf/quotation-pdf";
import { formatCurrency } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import type { QuotationStatus } from "@/types";

const statusVariant: Record<QuotationStatus, "neutral" | "info" | "success" | "purple" | "warning"> = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  converted: "purple",
  expired: "warning",
};

export default function QuotationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can, session } = usePermission();
  const canView = can("quotations.view");
  const canManage = can("quotations.manage");

  const quotation = useMemo(() => { void tick; return getQuotationById(id); }, [id, tick]);
  const dealer = quotation ? getDealerById(quotation.dealerId) : undefined;
  const company = getCompanySettings();
  const [updating, setUpdating] = useState(false);

  if (!canView) return <AccessDenied />;
  if (!quotation || !dealer) {
    return <div className="py-16 text-center text-muted-foreground">Quotation not found</div>;
  }

  const updateStatus = (status: QuotationStatus, action: string) => {
    if (updating || quotation.status === "converted") return;
    setUpdating(true);
    saveQuotation({ ...quotation, status, updatedAt: new Date().toISOString() });
    logActivity("quotation", quotation.id, action, session?.userId || "", session?.name || "System");
    toast.success(`Quotation marked as ${status}`);
    refresh();
    setUpdating(false);
  };

  const handleConvert = () => {
    const result = convertQuotationToInvoice(quotation.id, session?.userId || "");
    if (!result.ok) {
      toast.error("error" in result ? result.error : "Conversion failed");
      return;
    }
    if (!result.data) {
      toast.error("Conversion failed");
      return;
    }
    logActivity("quotation", quotation.id, "converted", session?.userId || "", session?.name || "System", result.data.invoiceNumber);
    toast.success("Converted to invoice");
    refresh();
    router.push(`/dashboard/invoices/${result.data.id}`);
  };

  const handleDownload = async () => {
    try {
      await downloadQuotationPDF(quotation, dealer, company);
      toast.success("PDF downloaded");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  return (
    <div>
      <Link href="/dashboard/quotations">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Quotations
        </Button>
      </Link>

      <PageHeader title={quotation.quotationNumber} description={quotation.dealerName}>
        <Button variant="outline" onClick={handleDownload}><Download className="h-4 w-4" /> Download PDF</Button>
        {canManage && quotation.status === "draft" && (
          <Button onClick={() => updateStatus("sent", "sent")} disabled={updating}>
            <Send className="h-4 w-4" /> Mark Sent
          </Button>
        )}
        {canManage && quotation.status === "sent" && (
          <Button onClick={() => updateStatus("accepted", "accepted")} disabled={updating}>
            <CheckCircle className="h-4 w-4" /> Mark Accepted
          </Button>
        )}
        {canManage && (quotation.status === "accepted" || quotation.status === "sent") && (
          <Button onClick={handleConvert} disabled={updating}>
            <FileText className="h-4 w-4" /> Convert to Invoice
          </Button>
        )}
        {quotation.convertedInvoiceId && (
          <Link href={`/dashboard/invoices/${quotation.convertedInvoiceId}`}>
            <Button variant="outline">View Invoice</Button>
          </Link>
        )}
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <ValuePill variant={statusVariant[quotation.status]} className="capitalize">{quotation.status}</ValuePill>
        <span className="text-sm text-muted-foreground">
          {format(parseISO(quotation.quotationDate), "dd MMM yyyy")} · Valid until {format(parseISO(quotation.validUntil), "dd MMM yyyy")}
        </span>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Grand Total</p><p className="text-2xl font-bold">{formatCurrency(quotation.grandTotal)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Line Items</p><p className="text-2xl font-bold">{quotation.lineItems.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Dealer</p><p className="text-lg font-semibold truncate">{dealer.name}</p></CardContent></Card>
      </div>

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Line Items</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left">Product</th>
                    <th className="px-4 py-2 text-right">Qty</th>
                    <th className="px-4 py-2 text-right">Rate</th>
                    <th className="px-4 py-2 text-right">GST</th>
                    <th className="px-4 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {quotation.lineItems.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="px-4 py-2">{item.productName}</td>
                      <td className="px-4 py-2 text-right">{item.quantity}</td>
                      <td className="px-4 py-2 text-right">{formatCurrency(item.rate)}</td>
                      <td className="px-4 py-2 text-right">{item.gstRate}%</td>
                      <td className="px-4 py-2 text-right font-medium">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="details" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Quotation Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(quotation.subtotal)}</span></div>
              {quotation.totalCgst > 0 && <div className="flex justify-between"><span className="text-muted-foreground">CGST</span><span>{formatCurrency(quotation.totalCgst)}</span></div>}
              {quotation.totalSgst > 0 && <div className="flex justify-between"><span className="text-muted-foreground">SGST</span><span>{formatCurrency(quotation.totalSgst)}</span></div>}
              {quotation.totalIgst > 0 && <div className="flex justify-between"><span className="text-muted-foreground">IGST</span><span>{formatCurrency(quotation.totalIgst)}</span></div>}
              <div className="flex justify-between font-bold pt-2 border-t"><span>Grand Total</span><span>{formatCurrency(quotation.grandTotal)}</span></div>
              {quotation.notes && <p className="pt-2 text-muted-foreground">{quotation.notes}</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
