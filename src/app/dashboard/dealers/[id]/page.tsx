"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Pencil, FileText, IndianRupee, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { InvoiceStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDealerById, getInvoices, getPayments } from "@/lib/repositories";
import { buildDealerLedger, getDealerOutstanding } from "@/lib/services/ledgerService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";

export default function DealerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("dealers.manage");
  const canCreateInvoice = can("invoices.create");
  const canManagePayments = can("payments.manage");

  const { dealer, invoices, payments, ledger, outstanding, totalSales } = useMemo(() => {
    void tick;
    const d = getDealerById(id);
    const allInvoices = getInvoices();
    const allPayments = getPayments();
    const dealerInvoices = allInvoices.filter((i) => i.dealerId === id && i.status !== "draft");
    const dealerPayments = allPayments.filter((p) => p.dealerId === id);
    const sales = dealerInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
    return {
      dealer: d,
      invoices: dealerInvoices.sort((a, b) => parseISO(b.invoiceDate).getTime() - parseISO(a.invoiceDate).getTime()),
      payments: dealerPayments.sort((a, b) => parseISO(b.paymentDate).getTime() - parseISO(a.paymentDate).getTime()),
      ledger: d ? buildDealerLedger(d, allInvoices, allPayments) : [],
      outstanding: d ? getDealerOutstanding(d, allInvoices, allPayments) : 0,
      totalSales: sales,
    };
  }, [id, tick]);

  if (!dealer) {
    return <div className="py-16 text-center text-muted-foreground">Dealer not found</div>;
  }

  const creditUtilization = dealer.creditLimit
    ? Math.min(100, Math.round((outstanding / dealer.creditLimit) * 100))
    : null;

  return (
    <div>
      <Link href="/dashboard/dealers">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Dealers
        </Button>
      </Link>

      <PageHeader title={dealer.name} description={`${dealer.city}, ${dealer.state}`}>
        {canManage && (
          <Link href={`/dashboard/dealers/${dealer.id}/edit`}>
            <Button variant="outline"><Pencil className="h-4 w-4" /> Edit</Button>
          </Link>
        )}
        <Link href={`/dashboard/reports?dealer=${dealer.id}`}>
          <Button variant="outline"><FileText className="h-4 w-4" /> Statement</Button>
        </Link>
        {canManagePayments && (
          <Link href="/dashboard/payments">
            <Button variant="outline"><IndianRupee className="h-4 w-4" /> Record Payment</Button>
          </Link>
        )}
        {canCreateInvoice && (
          <Link href={`/dashboard/invoices/new?dealer=${dealer.id}`}>
            <Button><Plus className="h-4 w-4" /> New Invoice</Button>
          </Link>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge variant={dealer.isActive ? "success" : "secondary"}>
          {dealer.isActive ? "Active" : "Inactive"}
        </Badge>
        {dealer.tags?.map((tag) => (
          <Badge key={tag} variant="outline">{tag}</Badge>
        ))}
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="invoices">Invoices ({invoices.length})</TabsTrigger>
          <TabsTrigger value="payments">Payments ({payments.length})</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Outstanding</p>
                <p className={`text-2xl font-bold ${outstanding > 0 ? "text-amber-600" : ""}`}>
                  {formatCurrency(outstanding)}
                </p>
                {creditUtilization !== null && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {creditUtilization}% of credit limit used
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Credit Limit</p>
                <p className="text-2xl font-bold">
                  {dealer.creditLimit ? formatCurrency(dealer.creditLimit) : "No limit"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{dealer.creditTermsDays} day terms</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Total Sales</p>
                <p className="text-2xl font-bold">{formatCurrency(totalSales)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{invoices.length} invoices</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Contact Details</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><span className="text-muted-foreground">Contact:</span> {dealer.contactPerson}</p>
                <p><span className="text-muted-foreground">Phone:</span> {dealer.phone}</p>
                <p><span className="text-muted-foreground">Email:</span> {dealer.email}</p>
                <p><span className="text-muted-foreground">GSTIN:</span> <span className="font-mono">{dealer.gstin}</span></p>
                <p><span className="text-muted-foreground">Address:</span> {dealer.address}, {dealer.city} - {dealer.pincode}</p>
                {dealer.openingBalance !== 0 && (
                  <p><span className="text-muted-foreground">Opening Balance:</span> {formatCurrency(dealer.openingBalance)}</p>
                )}
              </CardContent>
            </Card>

            {dealer.notes && (
              <Card>
                <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{dealer.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="invoices" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {invoices.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No invoices for this dealer</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Invoice #</th>
                      <th className="px-4 py-3 text-left font-medium">Date</th>
                      <th className="px-4 py-3 text-left font-medium">Due Date</th>
                      <th className="px-4 py-3 text-right font-medium">Amount</th>
                      <th className="px-4 py-3 text-center font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="border-b hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono font-medium">{inv.invoiceNumber}</td>
                        <td className="px-4 py-3">{format(parseISO(inv.invoiceDate), "dd MMM yyyy")}</td>
                        <td className="px-4 py-3">{format(parseISO(inv.dueDate), "dd MMM yyyy")}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(inv.grandTotal)}</td>
                        <td className="px-4 py-3 text-center"><InvoiceStatusBadge status={inv.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/dashboard/invoices/${inv.id}`}>
                            <Button variant="ghost" size="sm">View</Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {payments.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No payments recorded for this dealer</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Date</th>
                      <th className="px-4 py-3 text-left font-medium">Invoice</th>
                      <th className="px-4 py-3 text-right font-medium">Amount</th>
                      <th className="px-4 py-3 text-left font-medium">Mode</th>
                      <th className="px-4 py-3 text-left font-medium">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id} className="border-b hover:bg-muted/30">
                        <td className="px-4 py-3">{format(parseISO(p.paymentDate), "dd MMM yyyy")}</td>
                        <td className="px-4 py-3 font-mono text-xs">{p.invoiceNumber || "—"}</td>
                        <td className="px-4 py-3 text-right font-medium text-primary">{formatCurrency(p.amount)}</td>
                        <td className="px-4 py-3 uppercase">{p.mode}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.reference || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Reference</th>
                    <th className="px-4 py-2 text-left">Description</th>
                    <th className="px-4 py-2 text-right">Debit</th>
                    <th className="px-4 py-2 text-right">Credit</th>
                    <th className="px-4 py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id} className="border-b">
                      <td className="px-4 py-2">{format(parseISO(entry.date), "dd MMM yyyy")}</td>
                      <td className="px-4 py-2 font-mono text-xs">{entry.reference}</td>
                      <td className="px-4 py-2">{entry.description}</td>
                      <td className="px-4 py-2 text-right">{entry.debit ? formatCurrency(entry.debit) : "—"}</td>
                      <td className="px-4 py-2 text-right">{entry.credit ? formatCurrency(entry.credit) : "—"}</td>
                      <td className="px-4 py-2 text-right font-medium">{formatCurrency(entry.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
