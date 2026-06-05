"use client";

import { useState, useMemo, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied } from "@/components/shared/access-denied";
import { FormActions } from "@/components/shared/form-actions";
import { FormField, FormSection } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getPaymentById, getInvoices, savePayment, deletePayment, logActivity,
} from "@/lib/repositories";
import {
  validatePaymentAmount, getOpenInvoicesForDealer,
  getDealerTotalOutstanding, sumAllocations,
} from "@/lib/services/paymentAllocationService";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { cn, formatCurrency } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import type { Invoice, PaymentAllocation, PaymentMode } from "@/types";

const PAYMENT_MODES: PaymentMode[] = ["cash", "cheque", "neft", "upi"];

function getExistingAllocations(payment: NonNullable<ReturnType<typeof getPaymentById>>): PaymentAllocation[] {
  if (payment.allocations?.length) return payment.allocations;
  if (payment.invoiceId) {
    return [{
      invoiceId: payment.invoiceId,
      invoiceNumber: payment.invoiceNumber || "—",
      amount: payment.amount,
    }];
  }
  return [];
}

function getEditableOpenInvoices(
  dealerId: string,
  invoices: Invoice[],
  existingAllocations: PaymentAllocation[]
): Invoice[] {
  const open = getOpenInvoicesForDealer(dealerId, invoices);
  const openIds = new Set(open.map((inv) => inv.id));
  const extra = existingAllocations
    .map((a) => invoices.find((inv) => inv.id === a.invoiceId))
    .filter((inv): inv is Invoice => !!inv && !openIds.has(inv.id));
  return [...open, ...extra].sort(
    (a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime()
  );
}

function getAllocatableOutstanding(
  invoice: Invoice,
  existingAllocations: PaymentAllocation[]
): number {
  const currentAlloc = existingAllocations.find((a) => a.invoiceId === invoice.id)?.amount || 0;
  return getOutstandingAmount(invoice) + currentAlloc;
}

function allocatePaymentFIFOForEdit(
  amount: number,
  openInvoices: Invoice[],
  existingAllocations: PaymentAllocation[]
): PaymentAllocation[] {
  const allocations: PaymentAllocation[] = [];
  let remaining = amount;

  for (const inv of openInvoices) {
    if (remaining <= 0) break;
    const outstanding = getAllocatableOutstanding(inv, existingAllocations);
    if (outstanding <= 0) continue;
    const alloc = Math.min(remaining, outstanding);
    allocations.push({ invoiceId: inv.id, invoiceNumber: inv.invoiceNumber, amount: alloc });
    remaining -= alloc;
  }

  return allocations;
}

export default function EditPaymentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { refresh } = useDataRefresh();
  const { can, session } = usePermission();

  const payment = getPaymentById(id);
  const invoices = useMemo(() => getInvoices(), []);

  const existingAllocations = useMemo(
    () => (payment ? getExistingAllocations(payment) : []),
    [payment]
  );

  const [amount, setAmount] = useState(payment?.amount || 0);
  const [paymentDate, setPaymentDate] = useState(payment?.paymentDate || format(new Date(), "yyyy-MM-dd"));
  const [mode, setMode] = useState<PaymentMode>(payment?.mode || "neft");
  const [autoFifo, setAutoFifo] = useState(true);
  const [manualSelections, setManualSelections] = useState<Record<string, number>>({});
  const [amountError, setAmountError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const openInvoices = useMemo(
    () => (payment ? getEditableOpenInvoices(payment.dealerId, invoices, existingAllocations) : []),
    [payment, invoices, existingAllocations]
  );

  const dealerOutstanding = useMemo(() => {
    if (!payment) return 0;
    return getDealerTotalOutstanding(payment.dealerId, invoices) + payment.amount;
  }, [payment, invoices]);

  const fifoPreview = useMemo(
    () => (amount > 0 && payment ? allocatePaymentFIFOForEdit(amount, openInvoices, existingAllocations) : []),
    [amount, payment, openInvoices, existingAllocations]
  );

  useEffect(() => {
    if (!payment || initialized) return;
    const initial: Record<string, number> = {};
    existingAllocations.forEach((a) => {
      initial[a.invoiceId] = a.amount;
    });
    setManualSelections(initial);
    setAutoFifo(existingAllocations.length === 0);
    setInitialized(true);
  }, [payment, existingAllocations, initialized]);

  useEffect(() => {
    if (!payment) return;
    const result = validatePaymentAmount(amount, dealerOutstanding);
    setAmountError(result.valid ? null : result.error || null);
  }, [amount, dealerOutstanding, payment]);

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
    if (!payment) return;
    if (amount <= 0) { toast.error("Enter a valid amount"); return; }

    const validation = validatePaymentAmount(amount, dealerOutstanding);
    if (!validation.valid) { toast.error(validation.error); return; }

    const allocations = buildAllocations();
    const allocTotal = sumAllocations(allocations);

    if (allocations.length > 0 && Math.abs(allocTotal - amount) > 0.01) {
      toast.error(`Allocation total (${formatCurrency(allocTotal)}) must equal payment amount (${formatCurrency(amount)})`);
      return;
    }

    const result = savePayment({
      ...payment,
      amount,
      mode,
      paymentDate,
      allocations: allocations.length > 0 ? allocations : undefined,
      invoiceId: allocations.length === 1 ? allocations[0].invoiceId : undefined,
      invoiceNumber: allocations.length === 1 ? allocations[0].invoiceNumber : undefined,
    });

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    logActivity(
      "payment",
      payment.id,
      "updated",
      session?.userId || "",
      session?.name || "System",
      `${formatCurrency(amount)} from ${payment.dealerName} via ${mode.toUpperCase()}`
    );

    toast.success("Payment updated successfully");
    refresh();
    router.push(`/dashboard/payments/${payment.id}`);
  };

  const handleDelete = () => {
    if (!payment) return;
    deletePayment(payment.id);
    logActivity(
      "payment",
      payment.id,
      "deleted",
      session?.userId || "",
      session?.name || "System",
      `${formatCurrency(payment.amount)} from ${payment.dealerName}`
    );
    toast.success("Payment deleted");
    setDeleteOpen(false);
    refresh();
    router.push("/dashboard/payments");
  };

  if (!can("payments.manage")) return <AccessDenied />;

  if (!payment || !initialized) {
    return <div className="py-16 text-center text-muted-foreground">Payment not found</div>;
  }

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
      <Link href={`/dashboard/payments/${id}`}>
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Payment
        </Button>
      </Link>

      <PageHeader title="Edit Payment" description={`Update payment from ${payment.dealerName}`} />

      <div className="mx-auto max-w-4xl space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <FormSection title="Payment Details" description="Update payment information">
              <FormField label="Dealer" className="md:col-span-2">
                <Input value={payment.dealerName} readOnly className="bg-muted/50" />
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
            </FormSection>

            {openInvoices.length > 0 && (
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
                                  <td className="px-3 py-2 text-right">
                                    {inv ? formatCurrency(getAllocatableOutstanding(inv, existingAllocations)) : "—"}
                                  </td>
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
                          const outstanding = getAllocatableOutstanding(inv, existingAllocations);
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

            {openInvoices.length === 0 && (
              <Card>
                <CardContent className="p-4 text-sm text-muted-foreground">
                  No open invoices for this dealer. Payment will be saved without allocation.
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
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dealer Outstanding</span>
                  <span className="font-medium text-amber-600">{formatCurrency(dealerOutstanding)}</span>
                </div>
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
          onCancel={() => router.push(`/dashboard/payments/${id}`)}
          onSave={handleSave}
          saveLabel="Save Changes"
          cancelLabel="Cancel"
        >
          <Button type="button" variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            Delete Payment
          </Button>
        </FormActions>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Payment"
        description="This will remove the payment and reverse its allocations on linked invoices."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
