"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { FormField, FormSection } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { getProducts, adjustStock } from "@/lib/repositories";
import { validateRequired } from "@/lib/validation";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";

export default function StockAdjustmentsPage() {
  const { refresh } = useDataRefresh();
  const { can, session } = usePermission();

  const products = getProducts().filter((p) => p.isActive);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  if (!can("inventory.manage")) return <AccessDenied />;

  const selectedProduct = products.find((p) => p.id === productId);

  const validate = (): boolean => {
    const next: Record<string, string | null> = {
      productId: !productId ? "Select a product" : null,
      quantity: quantity === 0 ? "Quantity cannot be zero" : null,
      reason: validateRequired(reason, "Reason"),
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const handleSubmit = () => {
    if (!validate()) {
      toast.error("Please fix the errors below");
      return;
    }
    if (!session) {
      toast.error("Session expired");
      return;
    }

    const ok = adjustStock(productId, quantity, reason, session.userId, session.name);
    if (!ok) {
      toast.error("Adjustment failed — stock cannot go negative (block mode enabled)");
      return;
    }

    toast.success(`Stock adjusted by ${quantity > 0 ? "+" : ""}${quantity}`);
    setProductId("");
    setQuantity(0);
    setReason("");
    refresh();
  };

  return (
    <div>
      <Link href="/dashboard/inventory">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Inventory
        </Button>
      </Link>

      <PageHeader
        title="Stock Adjustment"
        description="Manually adjust stock for damage, recounts, or corrections"
      />

      <div className="max-w-xl space-y-6">
        {selectedProduct && (
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Current Stock</p>
              <p className="text-2xl font-bold">
                {selectedProduct.stockQty} {selectedProduct.unit}
              </p>
              {quantity !== 0 && (
                <p className="mt-1 text-sm text-muted-foreground">
                  After adjustment: {Math.max(0, selectedProduct.stockQty + quantity)} {selectedProduct.unit}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        <FormSection title="Adjustment Details" description="Use positive values to add stock, negative to remove">
          <FormField label="Product" required error={errors.productId}>
            <Select value={productId} onValueChange={(v) => { setProductId(v); setErrors((e) => ({ ...e, productId: null })); }}>
              <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.stockQty} {p.unit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField
            label="Quantity Change"
            required
            error={errors.quantity}
            helper="Positive to add, negative to deduct (e.g. -5 for 5 units removed)"
          >
            <Input
              type="number"
              value={quantity}
              onChange={(e) => { setQuantity(Number(e.target.value)); setErrors((er) => ({ ...er, quantity: null })); }}
              placeholder="e.g. 10 or -3"
            />
          </FormField>
          <FormField label="Reason" required error={errors.reason} className="md:col-span-2">
            <Textarea
              value={reason}
              onChange={(e) => { setReason(e.target.value); setErrors((er) => ({ ...er, reason: null })); }}
              rows={3}
              placeholder="e.g. Physical recount correction, damaged goods write-off..."
            />
          </FormField>
        </FormSection>

        <div className="flex gap-3">
          <Button onClick={handleSubmit}>Apply Adjustment</Button>
          <Link href="/dashboard/inventory">
            <Button variant="outline">Cancel</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
