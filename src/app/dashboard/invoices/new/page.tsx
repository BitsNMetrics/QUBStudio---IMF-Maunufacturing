"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft, Plus, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { FormField } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  getDealers, getProducts, getCompanySettings, getNextInvoiceNumber, saveInvoice, logActivity,
} from "@/lib/repositories";
import { calculateLineItem, calculateInvoiceTotals } from "@/lib/services/gstCalculator";
import { computeDueDate } from "@/lib/services/invoiceService";
import { aggregateLineItemsByProduct, checkStockAvailability } from "@/lib/services/stockService";
import { formatCurrency, generateId } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import type { InvoiceLineItem } from "@/types";

export default function NewInvoicePage() {
  const router = useRouter();
  const { can, session } = usePermission();
  const dealers = getDealers().filter((d) => d.isActive);
  const products = getProducts().filter((p) => p.isActive);
  const company = getCompanySettings();

  const [step, setStep] = useState(1);
  const [dealerId, setDealerId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [freightCharges, setFreightCharges] = useState(0);
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [rate, setRate] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);

  const dealer = dealers.find((d) => d.id === dealerId);
  const totals = useMemo(() => calculateInvoiceTotals(lineItems, freightCharges), [lineItems, freightCharges]);

  const getStock = (productId: string) => products.find((p) => p.id === productId)?.stockQty ?? 0;

  const stockIssues = useMemo(() => {
    const aggregated = aggregateLineItemsByProduct(lineItems);
    const issues: { productId: string; productName: string; quantity: number; available: number }[] = [];
    aggregated.forEach((qty, productId) => {
      const { available, sufficient } = checkStockAvailability(productId, qty, getStock);
      if (!sufficient) {
        const item = lineItems.find((li) => li.productId === productId);
        issues.push({ productId, productName: item?.productName ?? productId, quantity: qty, available });
      }
    });
    return issues;
  }, [lineItems, products]);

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

  const validateStock = (blockOnFail: boolean): boolean => {
    if (stockIssues.length === 0) return true;
    const mode = company.stockWarningMode;
    if (mode === "block" && blockOnFail) {
      toast.error("Insufficient stock for one or more items");
      return false;
    }
    if (mode === "warn") {
      toast.warning("Some items exceed available stock", {
        description: stockIssues.map((s) => `${s.productName}: need ${s.quantity}, have ${s.available}`).join("; "),
      });
    }
    return mode !== "block" || !blockOnFail;
  };

  const handleSave = (asDraft: boolean) => {
    if (!dealer) { toast.error("Select a dealer"); return; }
    if (lineItems.length === 0) { toast.error("Add at least one item"); return; }
    if (!asDraft && !validateStock(true)) return;
    if (!asDraft) validateStock(false);

    const invoiceNumber = getNextInvoiceNumber();
    const dueDate = computeDueDate(invoiceDate, dealer.creditTermsDays);
    const now = new Date().toISOString();

    const invoice = {
      id: generateId(),
      invoiceNumber,
      dealerId: dealer.id,
      dealerName: dealer.name,
      dealerState: dealer.state,
      invoiceDate,
      dueDate,
      lineItems,
      ...totals,
      amountPaid: 0,
      status: asDraft ? "draft" as const : "sent" as const,
      notes,
      createdBy: session?.userId || "",
      createdAt: now,
      updatedAt: now,
    };

    const result = saveInvoice(invoice, !asDraft);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    logActivity(
      "invoice",
      invoice.id,
      asDraft ? "created_draft" : "finalized",
      session?.userId || "",
      session?.name || "System",
      `${invoice.invoiceNumber} — ${formatCurrency(totals.grandTotal)}`
    );

    toast.success(asDraft ? "Invoice saved as draft" : "Invoice created successfully");
    router.push(`/dashboard/invoices/${invoice.id}`);
  };

  if (!can("invoices.create")) return <AccessDenied />;

  const StockBadge = ({ productId, qty }: { productId: string; qty: number }) => {
    const { available, sufficient } = checkStockAvailability(productId, qty, getStock);
    if (sufficient) {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <CheckCircle2 className="h-3 w-3" /> {available} avail.
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" className="gap-1 text-xs">
        <AlertTriangle className="h-3 w-3" /> {available}/{qty}
      </Badge>
    );
  };

  return (
    <div>
      <Link href="/dashboard/invoices" className="no-print">
        <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button>
      </Link>

      <PageHeader title="Create Invoice" description="GST-compliant tax invoice" />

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
              <Select value={dealerId} onValueChange={setDealerId}>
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
            <FormField label="Invoice Date" required>
              <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
            </FormField>
            <Button onClick={() => dealerId ? setStep(2) : toast.error("Select dealer")} className="w-full">Next: Add Items</Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader><CardTitle>Step 2: Line Items</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {company.stockWarningMode !== "allow" && stockIssues.length > 0 && (
              <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${company.stockWarningMode === "block" ? "border-destructive bg-destructive/10 text-destructive" : "border-amber-300 bg-amber-50 text-amber-800"}`}>
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {stockIssues.length} item(s) exceed available stock
                  {company.stockWarningMode === "block" ? " — finalize will be blocked" : ""}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Product" className="min-w-[200px]">
                <Select value={selectedProduct} onValueChange={onProductSelect}>
                  <SelectTrigger className="w-64"><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} — {formatCurrency(p.salePrice)} ({p.stockQty} {p.unit})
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
                      <th className="px-3 py-2 text-left">Stock</th>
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
                        <td className="px-3 py-2"><StockBadge productId={item.productId} qty={item.quantity} /></td>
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
              <p><strong>Date:</strong> {invoiceDate} · <strong>Due:</strong> {dealer ? computeDueDate(invoiceDate, dealer.creditTermsDays) : ""}</p>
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
              <Button onClick={() => handleSave(false)}>Finalize Invoice</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
