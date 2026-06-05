"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  ArrowLeft, Download, IndianRupee, Copy, Ban, Pencil, Printer, History,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  getInvoiceById, getDealerById, getCompanySettings, getPaymentsForInvoice,
  getActivityLogs, voidInvoice, duplicateInvoice,
} from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { downloadInvoicePDF } from "@/components/pdf/invoice-pdf";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { refresh, tick } = useDataRefresh();
  const { can, session } = usePermission();
  const canEdit = can("invoices.edit");
  const canPay = can("payments.manage");
  const canDelete = can("invoices.delete");

  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [duplicateOpen, setDuplicateOpen] = useState(false);

  const invoice = useMemo(() => { void tick; return getInvoiceById(id); }, [id, tick]);
  const dealer = invoice ? getDealerById(invoice.dealerId) : undefined;
  const company = getCompanySettings();
  const payments = useMemo(() => { void tick; return invoice ? getPaymentsForInvoice(invoice.id) : []; }, [invoice?.id, tick]);
  const activityLogs = useMemo(() => { void tick; return getActivityLogs("invoice", id); }, [id, tick]);

  if (!invoice || !dealer) {
    return <div className="py-16 text-center text-muted-foreground">Invoice not found</div>;
  }

  const outstanding = getOutstandingAmount(invoice);
  const isSameState = company.state.toLowerCase() === dealer.state.toLowerCase();
  const canVoid = canDelete && invoice.amountPaid === 0 && invoice.status !== "void";
  const isDraft = invoice.status === "draft";

  const handleDownload = async () => {
    try {
      await downloadInvoicePDF(invoice, dealer, company, "recipient");
      toast.success("PDF downloaded");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  const handleVoid = () => {
    if (!voidReason.trim()) { toast.error("Enter a reason for voiding"); return; }
    const ok = voidInvoice(id, voidReason, session?.userId || "", session?.name || "System");
    if (ok) {
      toast.success("Invoice voided");
      setVoidReason("");
      setVoidOpen(false);
      refresh();
    } else {
      toast.error("Cannot void this invoice");
    }
  };

  const handleDuplicate = () => {
    const dup = duplicateInvoice(id, session?.userId || "");
    if (dup) {
      toast.success(`Duplicated as ${dup.invoiceNumber}`);
      router.push(`/dashboard/invoices/${dup.id}/edit`);
    } else {
      toast.error("Failed to duplicate invoice");
    }
  };

  const getPaymentAmountForInvoice = (paymentId: string, amount: number, allocations?: { invoiceId: string; amount: number }[]) => {
    if (allocations) {
      const alloc = allocations.find((a) => a.invoiceId === invoice.id);
      return alloc?.amount ?? 0;
    }
    return amount;
  };

  return (
    <div>
      <div className="no-print">
        <Link href="/dashboard/invoices">
          <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back to Invoices</Button>
        </Link>

        <PageHeader title={invoice.invoiceNumber} description={invoice.dealerName}>
          <Button variant="outline" onClick={handleDownload}><Download className="h-4 w-4" /> Download PDF</Button>
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          {canEdit && isDraft && (
            <Link href={`/dashboard/invoices/${invoice.id}/edit`}>
              <Button variant="outline"><Pencil className="h-4 w-4" /> Edit</Button>
            </Link>
          )}
          <Button variant="outline" onClick={() => setDuplicateOpen(true)}><Copy className="h-4 w-4" /> Duplicate</Button>
          {canVoid && (
            <Button variant="destructive" onClick={() => setVoidOpen(true)}><Ban className="h-4 w-4" /> Void</Button>
          )}
          {canPay && outstanding > 0 && !isDraft && invoice.status !== "void" && (
            <Link href={`/dashboard/payments/new?invoice=${invoice.id}`}>
              <Button><IndianRupee className="h-4 w-4" /> Record Payment</Button>
            </Link>
          )}
        </PageHeader>
      </div>

      <div className="invoice-print">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <InvoiceStatusBadge status={invoice.status} />
          <span className="text-sm text-muted-foreground">
            {format(parseISO(invoice.invoiceDate), "dd MMM yyyy")} · Due {format(parseISO(invoice.dueDate), "dd MMM yyyy")}
          </span>
          {outstanding > 0 && invoice.status !== "void" && (
            <span className="text-sm font-medium text-amber-600">Outstanding: {formatCurrency(outstanding)}</span>
          )}
          {invoice.voidedAt && (
            <span className="text-sm text-destructive">Voided: {invoice.voidReason}</span>
          )}
        </div>

        <Tabs defaultValue="details">
          <TabsList className="no-print">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="items">Line Items</TabsTrigger>
            <TabsTrigger value="payments">Payment History</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <TabsContent value="details">
            <div className="grid gap-6 lg:grid-cols-2 mt-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Bill To</CardTitle></CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <p className="font-medium">{dealer.name}</p>
                  <p>{dealer.address}, {dealer.city}, {dealer.state} - {dealer.pincode}</p>
                  <p>GSTIN: {dealer.gstin}</p>
                  <p>Place of Supply: {dealer.state}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Summary</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(invoice.subtotal)}</span></div>
                  {(invoice.discountTotal ?? 0) > 0 && (
                    <div className="flex justify-between"><span>Discount</span><span>-{formatCurrency(invoice.discountTotal!)}</span></div>
                  )}
                  {invoice.totalCgst > 0 && <div className="flex justify-between"><span>CGST</span><span>{formatCurrency(invoice.totalCgst)}</span></div>}
                  {invoice.totalSgst > 0 && <div className="flex justify-between"><span>SGST</span><span>{formatCurrency(invoice.totalSgst)}</span></div>}
                  {invoice.totalIgst > 0 && <div className="flex justify-between"><span>IGST</span><span>{formatCurrency(invoice.totalIgst)}</span></div>}
                  {(invoice.freightCharges ?? 0) > 0 && (
                    <div className="flex justify-between"><span>Freight</span><span>{formatCurrency(invoice.freightCharges!)}</span></div>
                  )}
                  <div className="flex justify-between border-t pt-2 text-base font-bold">
                    <span>Grand Total</span><span>{formatCurrency(invoice.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground"><span>Paid</span><span>{formatCurrency(invoice.amountPaid)}</span></div>
                  <div className="flex justify-between font-medium"><span>Balance</span><span>{formatCurrency(outstanding)}</span></div>
                </CardContent>
              </Card>
            </div>
            {invoice.notes && (
              <Card className="mt-4">
                <CardContent className="p-4 text-sm"><strong>Notes:</strong> {invoice.notes}</CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="items">
            <Card className="mt-4">
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left">#</th>
                      <th className="px-4 py-2 text-left">Product</th>
                      <th className="px-4 py-2 text-left">HSN</th>
                      <th className="px-4 py-2 text-right">Qty</th>
                      <th className="px-4 py-2 text-right">Rate</th>
                      <th className="px-4 py-2 text-right">Disc %</th>
                      <th className="px-4 py-2 text-right">Taxable</th>
                      <th className="px-4 py-2 text-right">Tax</th>
                      <th className="px-4 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lineItems.map((item, i) => (
                      <tr key={item.id} className="border-b">
                        <td className="px-4 py-2">{i + 1}</td>
                        <td className="px-4 py-2">{item.productName}</td>
                        <td className="px-4 py-2 font-mono text-xs">{item.hsnCode}</td>
                        <td className="px-4 py-2 text-right">{item.quantity} {item.unit}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(item.rate)}</td>
                        <td className="px-4 py-2 text-right">{item.discountPercent ? `${item.discountPercent}%` : "—"}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(item.taxableAmount)}</td>
                        <td className="px-4 py-2 text-right">
                          {isSameState
                            ? `C:${formatCurrency(item.cgst)} S:${formatCurrency(item.sgst)}`
                            : formatCurrency(item.igst)}
                        </td>
                        <td className="px-4 py-2 text-right font-medium">{formatCurrency(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card className="mt-4">
              <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
              <CardContent className="p-0">
                {payments.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">No payments recorded for this invoice.</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2 text-left">Date</th>
                        <th className="px-4 py-2 text-right">Amount</th>
                        <th className="px-4 py-2 text-left">Mode</th>
                        <th className="px-4 py-2 text-left">Reference</th>
                        <th className="px-4 py-2 text-left">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments
                        .sort((a, b) => parseISO(b.paymentDate).getTime() - parseISO(a.paymentDate).getTime())
                        .map((p) => {
                          const allocated = getPaymentAmountForInvoice(p.id, p.amount, p.allocations);
                          if (allocated <= 0 && p.invoiceId !== invoice.id) return null;
                          const displayAmount = p.allocations ? allocated : p.amount;
                          return (
                            <tr key={p.id} className="border-b">
                              <td className="px-4 py-2">{format(parseISO(p.paymentDate), "dd MMM yyyy")}</td>
                              <td className="px-4 py-2 text-right font-medium text-primary">{formatCurrency(displayAmount)}</td>
                              <td className="px-4 py-2 uppercase">{p.mode}</td>
                              <td className="px-4 py-2 text-muted-foreground">{p.reference || "—"}</td>
                              <td className="px-4 py-2 text-muted-foreground">{p.notes || "—"}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity">
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <History className="h-4 w-4" /> Activity Log
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activityLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activity recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {activityLogs.map((log) => (
                      <div key={log.id} className="flex gap-3 text-sm border-b pb-3 last:border-0">
                        <div className="flex-1">
                          <p className="font-medium capitalize">{log.action.replace(/_/g, " ")}</p>
                          {log.details && <p className="text-muted-foreground">{log.details}</p>}
                        </div>
                        <div className="text-right text-xs text-muted-foreground shrink-0">
                          <p>{log.userName}</p>
                          <p>{format(parseISO(log.timestamp), "dd MMM yyyy HH:mm")}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Void Invoice</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will void {invoice.invoiceNumber} and restore stock. This action cannot be undone.
          </p>
          <Textarea
            placeholder="Reason for voiding..."
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVoidOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleVoid}>Void Invoice</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        title="Duplicate Invoice"
        description={`Create a new draft copy of ${invoice.invoiceNumber}?`}
        confirmLabel="Duplicate"
        onConfirm={handleDuplicate}
      />
    </div>
  );
}
