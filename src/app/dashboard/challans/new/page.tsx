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
  getDealers, getProducts, getCompanySettings, getInvoices,
  getNextChallanNumber, saveChallan, logActivity,
} from "@/lib/repositories";
import { calculateLineItem } from "@/lib/services/gstCalculator";
import { isBillableInvoice } from "@/lib/services/invoiceService";
import { formatCurrency, generateId } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import type { InvoiceLineItem } from "@/types";

export default function NewChallanPage() {
  const router = useRouter();
  const { can, session } = usePermission();
  const dealers = getDealers().filter((d) => d.isActive);
  const products = getProducts().filter((p) => p.isActive);
  const company = getCompanySettings();
  const billableInvoices = getInvoices().filter(
    (i) => isBillableInvoice(i.status) && i.documentType !== "credit_note"
  );

  const [step, setStep] = useState(1);
  const [dealerId, setDealerId] = useState("");
  const [linkedInvoiceId, setLinkedInvoiceId] = useState("");
  const [challanDate, setChallanDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);

  const dealer = dealers.find((d) => d.id === dealerId);
  const linkedInvoice = billableInvoices.find((i) => i.id === linkedInvoiceId);
  const dealerInvoices = useMemo(
    () => (dealerId ? billableInvoices.filter((i) => i.dealerId === dealerId) : []),
    [dealerId, billableInvoices]
  );

  const onDealerChange = (id: string) => {
    setDealerId(id);
    setLinkedInvoiceId("");
    setLineItems([]);
  };

  const onInvoiceLink = (invoiceId: string) => {
    setLinkedInvoiceId(invoiceId === "none" ? "" : invoiceId);
    if (invoiceId === "none") return;
    const inv = billableInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    setDealerId(inv.dealerId);
    setLineItems(inv.lineItems.map((li) => ({ ...li, id: generateId() })));
  };

  const onProductSelect = (productId: string) => {
    setSelectedProduct(productId);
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
        rate: product.salePrice,
        gstRate: product.gstRate,
      },
      company.state,
      dealer?.state || company.state
    );
    item.id = generateId();
    setLineItems([...lineItems, item]);
    setSelectedProduct("");
    setQuantity(1);
  };

  const updateQuantity = (id: string, value: number) => {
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
          quantity: value,
          rate: item.rate,
          discountPercent: item.discountPercent,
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

    const challanNumber = getNextChallanNumber();
    const now = new Date().toISOString();

    const challan = {
      id: generateId(),
      challanNumber,
      dealerId: dealer.id,
      dealerName: dealer.name,
      dealerState: dealer.state,
      challanDate,
      linkedInvoiceId: linkedInvoice?.id,
      linkedInvoiceNumber: linkedInvoice?.invoiceNumber,
      lineItems,
      status: asDraft ? "draft" as const : "dispatched" as const,
      notes,
      createdBy: session?.userId || "",
      createdAt: now,
      updatedAt: now,
    };

    saveChallan(challan);
    logActivity(
      "challan",
      challan.id,
      asDraft ? "created_draft" : "dispatched",
      session?.userId || "",
      session?.name || "System",
      `${challan.challanNumber} — ${dealer.name}`
    );

    toast.success(asDraft ? "Challan saved as draft" : "Challan dispatched");
    router.push(`/dashboard/challans/${challan.id}`);
  };

  if (!can("invoices.create")) return <AccessDenied />;

  return (
    <div>
      <Link href="/dashboard/challans" className="no-print">
        <Button variant="ghost" size="sm" className="mb-4"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button>
      </Link>

      <PageHeader
        title="Create Delivery Challan"
        description="Goods dispatch document — no GST or ledger impact"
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
          <CardHeader><CardTitle>Step 1: Dealer & Reference</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Dealer / Party" required>
              <Select value={dealerId} onValueChange={onDealerChange}>
                <SelectTrigger><SelectValue placeholder="Select dealer" /></SelectTrigger>
                <SelectContent>
                  {dealers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name} — {d.city}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Linked Invoice (optional)">
              <Select
                value={linkedInvoiceId || "none"}
                onValueChange={onInvoiceLink}
                disabled={!dealerId && dealerInvoices.length === 0}
              >
                <SelectTrigger><SelectValue placeholder="None — manual entry" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None — manual entry</SelectItem>
                  {dealerInvoices.map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {formatCurrency(inv.grandTotal)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {dealer && (
              <div className="rounded-lg bg-muted p-4 text-sm">
                <p><strong>{dealer.name}</strong></p>
                <p>{dealer.address}, {dealer.city}, {dealer.state}</p>
                <p>GSTIN: {dealer.gstin}</p>
              </div>
            )}

            <FormField label="Challan Date" required>
              <Input type="date" value={challanDate} onChange={(e) => setChallanDate(e.target.value)} />
            </FormField>

            <Button onClick={() => dealerId ? setStep(2) : toast.error("Select dealer")} className="w-full">
              Next: Add Items
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader><CardTitle>Step 2: Line Items</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {linkedInvoice && (
              <p className="text-sm text-muted-foreground">
                Items pre-filled from invoice {linkedInvoice.invoiceNumber}. Adjust quantities as needed.
              </p>
            )}

            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Product" className="min-w-[200px]">
                <Select value={selectedProduct} onValueChange={onProductSelect}>
                  <SelectTrigger className="w-64"><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({p.stockQty} {p.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Qty">
                <Input type="number" className="w-20" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} min={1} />
              </FormField>
              <Button onClick={addLineItem}><Plus className="h-4 w-4" /> Add</Button>
            </div>

            {lineItems.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-3 py-2 text-left">Product</th>
                      <th className="px-3 py-2 text-left">HSN</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-left">Unit</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item) => (
                      <tr key={item.id} className="border-b">
                        <td className="px-3 py-2">{item.productName}</td>
                        <td className="px-3 py-2 font-mono text-xs">{item.hsnCode}</td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            type="number"
                            className="w-16 ml-auto h-8 text-right"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, Number(e.target.value))}
                            min={1}
                          />
                        </td>
                        <td className="px-3 py-2">{item.unit}</td>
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
          <CardHeader><CardTitle>Step 3: Review & Save</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border p-4 text-sm space-y-1">
              <p><strong>Dealer:</strong> {dealer?.name}</p>
              <p><strong>Date:</strong> {challanDate}</p>
              {linkedInvoice && <p><strong>Linked Invoice:</strong> {linkedInvoice.invoiceNumber}</p>}
              <p><strong>Items:</strong> {lineItems.length} line(s) · {lineItems.reduce((s, li) => s + li.quantity, 0)} total qty</p>
              <p className="text-muted-foreground pt-2">
                This challan does not affect stock, GST, or dealer ledger.
              </p>
            </div>

            <FormField label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Vehicle no., driver name, etc." />
            </FormField>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button variant="secondary" onClick={() => handleSave(true)}>Save Draft</Button>
              <Button onClick={() => handleSave(false)}>Save & Dispatch</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
