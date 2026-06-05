"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { FormField } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  getInvoices, getCompanySettings, createCreditNoteFromInvoice, logActivity,
} from "@/lib/repositories";
import { calculateLineItem } from "@/lib/services/gstCalculator";
import { isBillableInvoice } from "@/lib/services/invoiceService";
import { formatCurrency } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import type { Invoice, InvoiceLineItem } from "@/types";

interface ReturnLine {
  sourceItem: InvoiceLineItem;
  selected: boolean;
  returnQty: number;
}

export default function NewCreditNotePage() {
  const router = useRouter();
  const { can, session } = usePermission();
  const company = getCompanySettings();

  const sourceInvoices = useMemo(
    () => getInvoices().filter(
      (i) => isBillableInvoice(i.status) && i.documentType !== "credit_note"
    ),
    []
  );

  const [step, setStep] = useState(1);
  const [sourceInvoiceId, setSourceInvoiceId] = useState("");
  const [reason, setReason] = useState("");
  const [returnLines, setReturnLines] = useState<ReturnLine[]>([]);

  const sourceInvoice = sourceInvoices.find((i) => i.id === sourceInvoiceId);

  const onSourceSelect = (invoiceId: string) => {
    setSourceInvoiceId(invoiceId);
    const inv = sourceInvoices.find((i) => i.id === invoiceId);
    if (!inv) { setReturnLines([]); return; }
    setReturnLines(
      inv.lineItems.map((li) => ({
        sourceItem: li,
        selected: false,
        returnQty: li.quantity,
      }))
    );
  };

  const toggleLine = (index: number, selected: boolean) => {
    setReturnLines(returnLines.map((rl, i) =>
      i === index ? { ...rl, selected } : rl
    ));
  };

  const updateReturnQty = (index: number, qty: number) => {
    setReturnLines(returnLines.map((rl, i) => {
      if (i !== index) return rl;
      const max = rl.sourceItem.quantity;
      return { ...rl, returnQty: Math.min(Math.max(1, qty), max) };
    }));
  };

  const selectedLines = returnLines.filter((rl) => rl.selected);

  const previewItems = useMemo(() => {
    if (!sourceInvoice) return [];
    return selectedLines.map((rl) => {
      const item = calculateLineItem(
        {
          productId: rl.sourceItem.productId,
          productName: rl.sourceItem.productName,
          hsnCode: rl.sourceItem.hsnCode,
          unit: rl.sourceItem.unit,
          quantity: rl.returnQty,
          rate: rl.sourceItem.rate,
          discountPercent: rl.sourceItem.discountPercent,
          gstRate: rl.sourceItem.gstRate,
        },
        company.state,
        sourceInvoice.dealerState
      );
      item.id = rl.sourceItem.id;
      return item;
    });
  }, [selectedLines, sourceInvoice, company.state]);

  const previewTotal = previewItems.reduce((s, li) => s + li.total, 0);

  const handleFinalize = () => {
    if (!sourceInvoice) { toast.error("Select a source invoice"); return; }
    if (previewItems.length === 0) { toast.error("Select at least one line to return"); return; }

    const result = createCreditNoteFromInvoice(
      sourceInvoice.id,
      previewItems,
      session?.userId || "",
      reason || undefined
    );

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    logActivity(
      "invoice",
      result.data!.id,
      "credit_note_created",
      session?.userId || "",
      session?.name || "System",
      `${result.data!.invoiceNumber} against ${sourceInvoice.invoiceNumber} — ${formatCurrency(previewTotal)}`
    );

    toast.success(`Credit note ${result.data!.invoiceNumber} created`);
    router.push(`/dashboard/invoices/${result.data!.id}`);
  };

  if (!can("invoices.create")) return <AccessDenied />;

  return (
    <div>
      <Link href="/dashboard/credit-notes" className="no-print">
        <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button>
      </Link>

      <PageHeader
        title="Create Credit Note"
        description="Issue a credit against a finalized invoice — reverses stock and reduces dealer balance"
      />

      <div className="mb-6 flex gap-2">
        {[1, 2, 3].map((s) => (
          <div key={s} className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {s}
          </div>
        ))}
      </div>

      {step === 1 && (
        <Card>
          <CardHeader><CardTitle>Step 1: Select Source Invoice</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Invoice" required>
              <Select value={sourceInvoiceId} onValueChange={onSourceSelect}>
                <SelectTrigger><SelectValue placeholder="Select invoice" /></SelectTrigger>
                <SelectContent>
                  {sourceInvoices.map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.dealerName} — {formatCurrency(inv.grandTotal)} ({format(parseISO(inv.invoiceDate), "dd MMM yyyy")})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {sourceInvoice && (
              <div className="rounded-lg bg-muted p-4 text-sm space-y-1">
                <p><strong>{sourceInvoice.dealerName}</strong></p>
                <p>Invoice: {sourceInvoice.invoiceNumber} · {format(parseISO(sourceInvoice.invoiceDate), "dd MMM yyyy")}</p>
                <p>Grand Total: {formatCurrency(sourceInvoice.grandTotal)} · Status: {sourceInvoice.status}</p>
                <p className="text-muted-foreground">{sourceInvoice.lineItems.length} line item(s)</p>
              </div>
            )}

            <Button
              onClick={() => sourceInvoiceId ? setStep(2) : toast.error("Select an invoice")}
              className="w-full"
            >
              Next: Select Lines
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && sourceInvoice && (
        <Card>
          <CardHeader><CardTitle>Step 2: Lines to Return</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Select items and quantities to credit from {sourceInvoice.invoiceNumber}.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-3 py-2 w-10"></th>
                    <th className="px-3 py-2 text-left">Product</th>
                    <th className="px-3 py-2 text-right">Invoiced Qty</th>
                    <th className="px-3 py-2 text-right">Return Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {returnLines.map((rl, index) => {
                    const preview = rl.selected
                      ? calculateLineItem(
                          {
                            productId: rl.sourceItem.productId,
                            productName: rl.sourceItem.productName,
                            hsnCode: rl.sourceItem.hsnCode,
                            unit: rl.sourceItem.unit,
                            quantity: rl.returnQty,
                            rate: rl.sourceItem.rate,
                            discountPercent: rl.sourceItem.discountPercent,
                            gstRate: rl.sourceItem.gstRate,
                          },
                          company.state,
                          sourceInvoice.dealerState
                        )
                      : null;

                    return (
                      <tr key={rl.sourceItem.id} className="border-b">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={rl.selected}
                            onChange={(e) => toggleLine(index, e.target.checked)}
                            className="rounded border-input"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <p>{rl.sourceItem.productName}</p>
                          <p className="text-xs text-muted-foreground">HSN {rl.sourceItem.hsnCode}</p>
                        </td>
                        <td className="px-3 py-2 text-right">{rl.sourceItem.quantity} {rl.sourceItem.unit}</td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            type="number"
                            className="w-20 ml-auto h-8 text-right"
                            value={rl.returnQty}
                            onChange={(e) => updateReturnQty(index, Number(e.target.value))}
                            min={1}
                            max={rl.sourceItem.quantity}
                            disabled={!rl.selected}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">{formatCurrency(rl.sourceItem.rate)}</td>
                        <td className="px-3 py-2 text-right font-medium">
                          {preview ? formatCurrency(preview.total) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedLines.length > 0 && (
              <p className="text-right text-sm font-medium">
                Selected credit: {formatCurrency(previewTotal)}
              </p>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => selectedLines.length ? setStep(3) : toast.error("Select at least one line")}>
                Next: Review
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && sourceInvoice && (
        <Card>
          <CardHeader><CardTitle>Step 3: Review & Finalize</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border p-4 text-sm space-y-1">
              <p><strong>Source Invoice:</strong> {sourceInvoice.invoiceNumber}</p>
              <p><strong>Dealer:</strong> {sourceInvoice.dealerName}</p>
              <p><strong>Lines:</strong> {previewItems.length}</p>
              <div className="mt-3 space-y-1">
                {previewItems.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>{item.productName} × {item.quantity}</span>
                    <span>{formatCurrency(item.total)}</span>
                  </div>
                ))}
              </div>
              <p className="text-lg font-bold pt-3 border-t mt-3">
                Credit Amount: {formatCurrency(previewTotal)}
              </p>
              <p className="text-muted-foreground text-xs pt-1">
                Stock will be restored and dealer ledger will be credited on finalize.
              </p>
            </div>

            <FormField label="Reason / Notes">
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Return reason, damage details, etc."
              />
            </FormField>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={handleFinalize}>Finalize Credit Note</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
