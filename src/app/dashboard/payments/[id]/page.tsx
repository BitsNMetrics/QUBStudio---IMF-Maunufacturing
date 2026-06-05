"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Download, IndianRupee, Pencil } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PaymentModePill } from "@/components/shared/value-pill";
import { getPaymentById, getDealerById, getCompanySettings } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { downloadPaymentReceiptPDF } from "@/components/pdf/payment-receipt-pdf";

export default function PaymentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermission();
  const canManage = can("payments.manage");

  const payment = getPaymentById(id);
  const dealer = payment ? getDealerById(payment.dealerId) : undefined;
  const company = getCompanySettings();

  if (!payment || !dealer) {
    return <div className="py-16 text-center text-muted-foreground">Payment not found</div>;
  }

  const allocations = payment.allocations?.length
    ? payment.allocations
    : payment.invoiceId
      ? [{ invoiceId: payment.invoiceId, invoiceNumber: payment.invoiceNumber || "—", amount: payment.amount }]
      : [];

  const handleDownloadReceipt = async () => {
    try {
      await downloadPaymentReceiptPDF(payment, dealer, company);
      toast.success("Receipt downloaded");
    } catch {
      toast.error("Failed to generate receipt PDF");
    }
  };

  return (
    <div>
      <Link href="/dashboard/payments">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Payments
        </Button>
      </Link>

      <PageHeader
        title={formatCurrency(payment.amount)}
        description={`Payment from ${payment.dealerName}`}
      >
        <Button variant="outline" onClick={handleDownloadReceipt}>
          <Download className="h-4 w-4" /> Download Receipt
        </Button>
        {canManage && (
          <Link href={`/dashboard/payments/${id}/edit`}>
            <Button variant="outline">
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          </Link>
        )}
        {canManage && allocations.length === 1 && allocations[0].invoiceId && (
          <Link href={`/dashboard/invoices/${allocations[0].invoiceId}`}>
            <Button variant="outline">View Invoice</Button>
          </Link>
        )}
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <PaymentModePill mode={payment.mode} />
        <span className="text-sm text-muted-foreground">
          {format(parseISO(payment.paymentDate), "dd MMM yyyy")}
        </span>
        {payment.reference && (
          <span className="text-sm text-muted-foreground">Ref: {payment.reference}</span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <IndianRupee className="h-4 w-4" /> Allocation Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {allocations.length > 0 ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left">Invoice #</th>
                    <th className="px-4 py-3 text-right">Allocated Amount</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((a) => (
                    <tr key={a.invoiceId} className="border-b">
                      <td className="px-4 py-3 font-mono font-medium">{a.invoiceNumber}</td>
                      <td className="px-4 py-3 text-right font-medium text-primary">
                        {formatCurrency(a.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/dashboard/invoices/${a.invoiceId}`}>
                          <Button variant="ghost" size="sm">View</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/30">
                    <td className="px-4 py-3 font-medium">Total</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(payment.amount)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            ) : (
              <CardContent className="p-4 text-sm text-muted-foreground">
                No invoice allocations — general payment recorded against dealer account.
              </CardContent>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Payment Info</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-bold">{formatCurrency(payment.amount)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{format(parseISO(payment.paymentDate), "dd MMM yyyy")}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Mode</span><span className="uppercase">{payment.mode}</span></div>
              {payment.reference && <div className="flex justify-between"><span className="text-muted-foreground">Reference</span><span>{payment.reference}</span></div>}
              <div className="flex justify-between"><span className="text-muted-foreground">Recorded</span><span>{format(parseISO(payment.createdAt), "dd MMM yyyy HH:mm")}</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Dealer</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{dealer.name}</p>
              <p className="text-muted-foreground">{dealer.contactPerson}</p>
              <p className="text-muted-foreground">{dealer.city}, {dealer.state}</p>
              <p className="font-mono text-xs">{dealer.gstin}</p>
              <p className="text-muted-foreground">{dealer.phone}</p>
              <Link href={`/dashboard/dealers/${dealer.id}`}>
                <Button variant="link" size="sm" className="px-0 mt-2">View Dealer Profile</Button>
              </Link>
            </CardContent>
          </Card>

          {payment.notes && (
            <Card>
              <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
              <CardContent className="text-sm">{payment.notes}</CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
