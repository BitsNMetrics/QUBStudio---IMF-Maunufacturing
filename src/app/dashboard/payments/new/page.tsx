"use client";

import { Suspense, useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied } from "@/components/shared/access-denied";
import { FormActions } from "@/components/shared/form-actions";
import { FormField, FormSection } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  getDealers, getInvoices, savePayment, logActivity,
} from "@/lib/repositories";
import {
  allocatePaymentFIFO, validatePaymentAmount, getOpenInvoicesForDealer,
  getDealerTotalOutstanding, sumAllocations,
} from "@/lib/services/paymentAllocationService";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { cn, formatCurrency, generateId } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import type { PaymentAllocation, PaymentMode } from "@/types";

const PAYMENT_MODES: PaymentMode[] = ["cash", "cheque", "neft", "upi"];

function NewPaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useDataRefresh();
  const { can, session } = usePermission();

  const [dealerId, setDealerId] = useState("");
  const [amount, setAmount] = useState(0);
  const [paymentDate, setPaymentDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [mode, setMode] = useState<PaymentMode>("neft");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [autoFifo, setAutoFifo] = useState(true);
  const [manualSelections, setManualSelections] = useState<Record<string, number>>({});
  const [amountError, setAmountError] = useState<string | null>(null);

  const dealers = useMemo(() => getDealers().filter((d) => d.isActive), []);
  const invoices = useMemo(() => getInvoices(), []);

  const openInvoices = useMemo(
    () => (dealerId ? getOpenInvoicesForDealer(dealerId, invoices) : []),
    [dealerId, invoices]
  );

  const dealerOutstanding = useMemo(
    () => (dealerId ? getDealerTotalOutstanding(dealerId, invoices) : 0),
    [dealerId, invoices]
  );

  const fifoPreview = useMemo(
    () => (amount > 0 && dealerId ? allocatePaymentFIFO(amount, openInvoices) : []),
    [amount, dealerId, openInvoices]
  );

  useEffect(() => {
    const preInvoice = searchParams.get("invoice");
    if (preInvoice) {
      const inv = invoices.find((i) => i.id === preInvoice);
      if (inv) {
        setDealerId(inv.dealerId);
        setAmount(getOutstandingAmount(inv));
        setAutoFifo(false);
        setManualSelections({ [inv.id]: getOutstandingAmount(inv) });
      }
    }
  }, [searchParams, invoices]);

  useEffect(() => {
    if (!dealerId) return;
    const result = validatePaymentAmount(amount, dealerOutstanding);
    setAmountError(result.valid ? null : result.error || null);
  }, [amount, dealerOutstanding, dealerId]);

  const handleDealerChange = (id: string) => {
    setDealerId(id);
    setAmount(0);
    setManualSelections({});
    setAmountError(null);
  };

  const toggleManualInvoice = (invoiceId: string, outstanding: number) => {
    setManualSelections((prev) => {
      const next = { ...prev };
      if (next[invoiceId] !== undefined) {
        delete next[invoiceId];
      } else {
        next[invoiceId] = outstanding;
      }
      return next;
    });
  };

  const setManualAmount = (invoiceId: string, value: number) => {
    setManualSelections((prev) => ({ ...prev, [invoiceId]: value }));
  };

  const buildAllocations = (): PaymentAllocation[] => {
    if (autoFifo) return fifoPreview;
    return openInvoices
      .filter((inv) => manualSelections[inv.id] !== undefined && manualSelections[inv.id] > 0)
      .map((inv) => ({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        amount: manualSelections[inv.id],
      }));
  };

  const handleSave = () => {
    if (!dealerId) { toast.error("Select a dealer"); return; }
    if (amount <= 0) { toast.error("Enter a valid amount"); return; }

    const validation = validatePaymentAmount(amount, dealerOutstanding);
    if (!validation.valid) { toast.error(validation.error); return; }

    const allocations = buildAllocations();
    const allocTotal = sumAllocations(allocations);

    if (allocations.length > 0 && Math.abs(allocTotal - amount) > 0.01) {
      toast.error(`Allocation total (${formatCurrency(allocTotal)}) must equal payment amount (${formatCurrency(amount)})`);
      return;
    }

    const dealer = dealers.find((d) => d.id === dealerId);
    const now = new Date().toISOString();
    const paymentId = generateId();

    const result = savePayment({
      id: paymentId,
      dealerId,
      dealerName: dealer?.name || "",
      allocations: allocations.length > 0 ? allocations : undefined,
      invoiceId: allocations.length === 1 ? allocations[0].invoiceId : undefined,
      invoiceNumber: allocations.length === 1 ? allocations[0].invoiceNumber : undefined,
      amount,
      mode,
      reference: reference || undefined,
      paymentDate,
      notes: notes || undefined,
      createdBy: session?.userId || "",
      createdAt: now,
    });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    logActivity(
      "payment",
      paymentId,
      "created",
      session?.userId || "",
      session?.name || "System",
      `${formatCurrency(amount)} from ${dealer?.name} via ${mode.toUpperCase()}`
    );

    toast.success("Payment recorded successfully");
    refresh();
    router.push(`/dashboard/payments/${paymentId}`);
  };

  if (!can("payments.manage")) return <AccessDenied />;

  const manualAllocTotal = sumAllocations(
    openInvoices
      .filter((inv) => manualSelections[inv.id] !== undefined)
      .map((inv) => ({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        amount: manualSelections[inv.id] || 0,
      }))
  );

  return (
    <div>
      <Link href="/dashboard/payments">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Payments
        </Button>
      </Link>

      <PageHeader title="Record Payment" description="Allocate payment to open invoices" />

      <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <FormSection title="Payment Details" description="Enter payment information">
            <FormField label="Dealer" required className="md:col-span-2">
              <Select value={dealerId} onValueChange={handleDealerChange}>
                <SelectTrigger><SelectValue placeholder="Select dealer" /></SelectTrigger>
                <SelectContent>
                  {dealers.map((d) => {
                    const outstanding = getDealerTotalOutstanding(d.id, invoices);
                    return (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name} — {formatCurrency(outstanding)} outstanding
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Amount" required error={amountError}>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={amount || ""}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </FormField>

            <FormField label="Payment Date" required>
              <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </FormField>

            <FormField label="Mode" required>
              <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_MODES.map((m) => (
                    <SelectItem key={m} value={m} className="uppercase">{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Reference">
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR / Cheque no." />
            </FormField>

            <FormField label="Notes" className="md:col-span-2">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
            </FormField>
          </FormSection>

          {dealerId && openInvoices.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">Invoice Allocation</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Outstanding: {formatCurrency(dealerOutstanding)} across {openInvoices.length} invoice(s)
                  </p>
                </div>
                <div className="flex rounded-lg border p-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn("h-7 px-3", autoFifo && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground")}
                    onClick={() => setAutoFifo(true)}
                  >
                    Auto FIFO
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn("h-7 px-3", !autoFifo && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground")}
                    onClick={() => setAutoFifo(false)}
                  >
                    Manual
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {autoFifo ? (
                  <div className="px-4 pb-4">
                    {fifoPreview.length > 0 ? (
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-muted/50">
                            <th className="px-3 py-2 text-left">Invoice</th>
                            <th className="px-3 py-2 text-left">Due Date</th>
                            <th className="px-3 py-2 text-right">Outstanding</th>
                            <th className="px-3 py-2 text-right">Allocated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {fifoPreview.map((a) => {
                            const inv = openInvoices.find((i) => i.id === a.invoiceId);
                            return (
                              <tr key={a.invoiceId} className="border-b">
                                <td className="px-3 py-2 font-mono text-xs">{a.invoiceNumber}</td>
                                <td className="px-3 py-2">{inv ? format(parseISO(inv.dueDate), "dd MMM yyyy") : "—"}</td>
                                <td className="px-3 py-2 text-right">{inv ? formatCurrency(getOutstandingAmount(inv)) : "—"}</td>
                                <td className="px-3 py-2 text-right font-medium text-primary">{formatCurrency(a.amount)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : (
                      <p className="text-sm text-muted-foreground">Enter an amount to preview FIFO allocation</p>
                    )}
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="w-10 px-3 py-2" />
                        <th className="px-3 py-2 text-left">Invoice</th>
                        <th className="px-3 py-2 text-left">Due Date</th>
                        <th className="px-3 py-2 text-right">Outstanding</th>
                        <th className="px-3 py-2 text-right">Allocate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {openInvoices.map((inv) => {
                        const outstanding = getOutstandingAmount(inv);
                        const selected = manualSelections[inv.id] !== undefined;
                        return (
                          <tr key={inv.id} className="border-b">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => toggleManualInvoice(inv.id, outstanding)}
                              />
                            </td>
                            <td className="px-3 py-2 font-mono text-xs">{inv.invoiceNumber}</td>
                            <td className="px-3 py-2">{format(parseISO(inv.dueDate), "dd MMM yyyy")}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(outstanding)}</td>
                            <td className="px-3 py-2 text-right">
                              {selected ? (
                                <Input
                                  type="number"
                                  min={0}
                                  max={outstanding}
                                  step={0.01}
                                  className="w-28 ml-auto text-right"
                                  value={manualSelections[inv.id] || ""}
                                  onChange={(e) => setManualAmount(inv.id, Number(e.target.value))}
                                />
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          )}

          {dealerId && openInvoices.length === 0 && (
            <Card>
              <CardContent className="p-4 text-sm text-muted-foreground">
                No open invoices for this dealer. Payment will be recorded without allocation.
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Summary</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Amount</span>
                <span className="font-bold text-lg">{formatCurrency(amount)}</span>
              </div>
              {dealerId && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dealer Outstanding</span>
                  <span className="font-medium text-amber-600">{formatCurrency(dealerOutstanding)}</span>
                </div>
              )}
              {!autoFifo && manualAllocTotal > 0 && (
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">Manual Allocation</span>
                  <span className={Math.abs(manualAllocTotal - amount) > 0.01 ? "text-destructive font-medium" : "font-medium"}>
                    {formatCurrency(manualAllocTotal)}
                  </span>
                </div>
              )}
              {autoFifo && fifoPreview.length > 0 && (
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">FIFO Allocation</span>
                  <span className="font-medium">{formatCurrency(sumAllocations(fifoPreview))}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <FormActions
        onCancel={() => router.back()}
        onSave={handleSave}
        saveLabel="Record Payment"
        cancelLabel="Cancel"
      />
      </div>
    </div>
  );
}

export default function NewPaymentPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <NewPaymentContent />
    </Suspense>
  );
}
