"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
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
  getDealers, getProducts, getCompanySettings, getNextQuotationNumber, saveQuotation,
} from "@/lib/repositories";
import { calculateLineItem, calculateInvoiceTotals } from "@/lib/services/gstCalculator";
import { computeDueDate } from "@/lib/services/invoiceService";
import { formatCurrency, generateId } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import type { InvoiceLineItem } from "@/types";

export default function NewQuotationPage() {
  const router = useRouter();
  const { can, session } = usePermission();
  const dealers = getDealers().filter((d) => d.isActive);
  const products = getProducts().filter((p) => p.isActive);
  const company = getCompanySettings();

  const [step, setStep] = useState(1);
  const [dealerId, setDealerId] = useState("");
  const [quotationDate, setQuotationDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [freightCharges, setFreightCharges] = useState(0);
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [rate, setRate] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);

  const dealer = dealers.find((d) => d.id === dealerId);
  const totals = useMemo(() => calculateInvoiceTotals(lineItems, freightCharges), [lineItems, freightCharges]);

  const defaultValidUntil = dealer
    ? computeDueDate(quotationDate, dealer.creditTermsDays || company.defaultCreditDays)
    : "";

  const onDealerSelect = (id: string) => {
    setDealerId(id);
    const d = dealers.find((x) => x.id === id);
    if (d) {
      setValidUntil(computeDueDate(quotationDate, d.creditTermsDays || company.defaultCreditDays));
    }
  };

  const onQuotationDateChange = (date: string) => {
    setQuotationDate(date);
    if (dealer) {
      setValidUntil(computeDueDate(date, dealer.creditTermsDays || company.defaultCreditDays));
    }
  };

  const onProductSelect = (productId: string) => {
    setSelectedProduct(productId);
    const product = products.find((p) => p.id === productId);
    if (product) setRate(product.salePrice);
  };

  const addLineItem = () => {
    const product = products.find((p) => p.id === selectedProduct);
    if (!product || quantity <= 0) { toast.error("Select product and quantity"); return; }

    const item = calculateLineItem(
      {
        productId: product.id,
        productName: product.name,
        hsnCode: product.hsnCode,
        unit: product.unit,
        quantity,
        rate: rate || product.salePrice,
        discountPercent: discountPercent || undefined,
        gstRate: product.gstRate,
      },
      company.state,
      dealer?.state || company.state
    );
    item.id = generateId();
    setLineItems([...lineItems, item]);
    setSelectedProduct("");
    setQuantity(1);
    setRate(0);
    setDiscountPercent(0);
  };

  const updateLineItem = (id: string, field: "quantity" | "rate" | "discountPercent", value: number) => {
    setLineItems(lineItems.map((item) => {
      if (item.id !== id) return item;
      const product = products.find((p) => p.id === item.productId);
      if (!product) return item;
      const updated = calculateLineItem(
        {
          productId: item.productId,
          productName: item.productName,
          hsnCode: item.hsnCode,
          unit: item.unit,
          quantity: field === "quantity" ? value : item.quantity,
          rate: field === "rate" ? value : item.rate,
          discountPercent: field === "discountPercent" ? value : item.discountPercent,
          gstRate: product.gstRate,
        },
        company.state,
        dealer?.state || company.state
      );
      updated.id = item.id;
      return updated;
    }));
  };

  const removeItem = (id: string) => setLineItems(lineItems.filter((i) => i.id !== id));

  const handleSave = (asDraft: boolean) => {
    if (!dealer) { toast.error("Select a dealer"); return; }
    if (lineItems.length === 0) { toast.error("Add at least one item"); return; }

    const quotationNumber = getNextQuotationNumber();
    const now = new Date().toISOString();
    const resolvedValidUntil = validUntil || defaultValidUntil;

    const quotation = {
      id: generateId(),
      quotationNumber,
      dealerId: dealer.id,
      dealerName: dealer.name,
      dealerState: dealer.state,
      quotationDate,
      validUntil: resolvedValidUntil,
      lineItems,
      ...totals,
      status: asDraft ? "draft" as const : "sent" as const,
      notes,
      createdBy: session?.userId || "",
      createdAt: now,
      updatedAt: now,
    };

    saveQuotation(quotation);
    toast.success(asDraft ? "Quotation saved as draft" : "Quotation created and marked sent");
    router.push(`/dashboard/quotations/${quotation.id}`);
  };

  if (!can("quotations.manage")) return <AccessDenied />;

  return (
    <div>
      <Link href="/dashboard/quotations" className="no-print">
        <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button>
      </Link>

      <PageHeader title="Create Quotation" description="GST-compliant price quotation" />

      <div className="mb-6 flex gap-2">
        {[1, 2, 3].map((s) => (
          <div key={s} className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {s}
          </div>
        ))}
      </div>

      {step === 1 && (
        <Card>
          <CardHeader><CardTitle>Step 1: Select Dealer</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Dealer / Party" required>
              <Select value={dealerId} onValueChange={onDealerSelect}>
                <SelectTrigger><SelectValue placeholder="Select dealer" /></SelectTrigger>
                <SelectContent>
                  {dealers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name} — {d.city}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {dealer && (
              <div className="rounded-lg bg-muted p-4 text-sm">
                <p><strong>{dealer.name}</strong></p>
                <p>{dealer.address}, {dealer.city}, {dealer.state}</p>
                <p>GSTIN: {dealer.gstin} · Credit: {dealer.creditTermsDays} days</p>
                <p className="mt-1 text-muted-foreground">
                  GST Type: {dealer.state.toLowerCase() === company.state.toLowerCase() ? "CGST + SGST" : "IGST"}
                </p>
              </div>
            )}
            <FormField label="Quotation Date" required>
              <Input type="date" value={quotationDate} onChange={(e) => onQuotationDateChange(e.target.value)} />
            </FormField>
            <FormField label="Valid Until" required>
              <Input
                type="date"
                value={validUntil || defaultValidUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </FormField>
            <Button onClick={() => dealerId ? setStep(2) : toast.error("Select dealer")} className="w-full">Next: Add Items</Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader><CardTitle>Step 2: Line Items</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Product" className="min-w-[200px]">
                <Select value={selectedProduct} onValueChange={onProductSelect}>
                  <SelectTrigger className="w-64"><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} — {formatCurrency(p.salePrice)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Qty">
                <Input type="number" className="w-20" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} min={1} />
              </FormField>
              <FormField label="Rate">
                <Input type="number" className="w-28" value={rate || ""} onChange={(e) => setRate(Number(e.target.value))} min={0} />
              </FormField>
              <FormField label="Disc %">
                <Input type="number" className="w-20" value={discountPercent || ""} onChange={(e) => setDiscountPercent(Number(e.target.value))} min={0} max={100} />
              </FormField>
              <Button onClick={addLineItem}><Plus className="h-4 w-4" /> Add</Button>
            </div>

            {lineItems.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-3 py-2 text-left">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Disc %</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item) => (
                      <tr key={item.id} className="border-b">
                        <td className="px-3 py-2">
                          <p>{item.productName}</p>
                          <p className="text-xs text-muted-foreground">HSN {item.hsnCode}</p>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            type="number"
                            className="w-16 ml-auto h-8 text-right"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(item.id, "quantity", Number(e.target.value))}
                            min={1}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            type="number"
                            className="w-24 ml-auto h-8 text-right"
                            value={item.rate}
                            onChange={(e) => updateLineItem(item.id, "rate", Number(e.target.value))}
                            min={0}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            type="number"
                            className="w-16 ml-auto h-8 text-right"
                            value={item.discountPercent ?? ""}
                            onChange={(e) => updateLineItem(item.id, "discountPercent", Number(e.target.value))}
                            min={0}
                            max={100}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">{item.gstRate}%</td>
                        <td className="px-3 py-2 text-right font-medium">{formatCurrency(item.total)}</td>
                        <td className="px-3 py-2">
                          <Button variant="ghost" size="icon" onClick={() => removeItem(item.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => lineItems.length ? setStep(3) : toast.error("Add items")}>Next: Review</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader><CardTitle>Step 3: Review & Finalize</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border p-4">
              <p><strong>Dealer:</strong> {dealer?.name}</p>
              <p><strong>Date:</strong> {quotationDate} · <strong>Valid Until:</strong> {validUntil || defaultValidUntil}</p>
              <div className="mt-4 space-y-1 text-right">
                <p>Subtotal: {formatCurrency(totals.subtotal)}</p>
                {(totals.discountTotal ?? 0) > 0 && <p>Discount: -{formatCurrency(totals.discountTotal!)}</p>}
                {totals.totalCgst > 0 && <p>CGST: {formatCurrency(totals.totalCgst)}</p>}
                {totals.totalSgst > 0 && <p>SGST: {formatCurrency(totals.totalSgst)}</p>}
                {totals.totalIgst > 0 && <p>IGST: {formatCurrency(totals.totalIgst)}</p>}
                <FormField label="Freight Charges" className="mt-3 text-left">
                  <Input
                    type="number"
                    value={freightCharges || ""}
                    onChange={(e) => setFreightCharges(Number(e.target.value))}
                    min={0}
                    className="max-w-xs"
                  />
                </FormField>
                <p className="text-lg font-bold pt-2">Grand Total: {formatCurrency(totals.grandTotal)}</p>
              </div>
            </div>
            <FormField label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </FormField>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button variant="secondary" onClick={() => handleSave(true)}>Save Draft</Button>
              <Button onClick={() => handleSave(false)}>Finalize & Mark Sent</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
