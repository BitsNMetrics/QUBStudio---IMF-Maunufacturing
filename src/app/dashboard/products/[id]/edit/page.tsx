"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { FormActions } from "@/components/shared/form-actions";
import { FormField, FormSection } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getProductById, saveProduct } from "@/lib/repositories";
import { validateRequired } from "@/lib/validation";
import { usePermission } from "@/hooks/usePermission";
import type { GstRate } from "@/types";

const CATEGORIES = [
  "Fertilizers", "Seeds", "Pesticides", "Micronutrients",
  "Bio Products", "Organic", "Growth Promoters", "Equipment",
];
const GST_RATES: GstRate[] = [0, 5, 12, 18, 28];

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can } = usePermission();
  const product = getProductById(id);

  const [form, setForm] = useState(product ? { ...product } : null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  if (!can("products.manage")) return <AccessDenied />;
  if (!product || !form) {
    return <div className="py-16 text-center text-muted-foreground">Product not found</div>;
  }

  const validate = (): boolean => {
    const next: Record<string, string | null> = {
      name: validateRequired(form.name, "Product name"),
      hsnCode: validateRequired(form.hsnCode, "HSN code"),
      unit: validateRequired(form.unit, "Unit"),
      mrp: form.mrp <= 0 ? "MRP must be greater than 0" : null,
      salePrice: form.salePrice <= 0 ? "Sale price must be greater than 0" : null,
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const handleSave = () => {
    if (!validate()) {
      toast.error("Please fix the errors below");
      return;
    }
    saveProduct(form);
    toast.success("Product updated successfully");
    router.push(`/dashboard/products/${id}`);
  };

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => prev ? { ...prev, [key]: value } : prev);
    setErrors((prev) => ({ ...prev, [key]: null }));
  };

  return (
    <div>
      <Link href={`/dashboard/products/${id}`}>
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Product
        </Button>
      </Link>

      <PageHeader title="Edit Product" description={form.name} />

      <div className="mx-auto max-w-4xl space-y-6">
        <FormSection title="Product Details">
          <FormField label="Product Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </FormField>
          <FormField label="HSN Code" required error={errors.hsnCode}>
            <Input value={form.hsnCode} onChange={(e) => set("hsnCode", e.target.value)} className="font-mono" />
          </FormField>
          <FormField label="Category">
            <Select value={form.category} onValueChange={(v) => set("category", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <FormField label="Unit" required error={errors.unit}>
            <Input value={form.unit} onChange={(e) => set("unit", e.target.value)} />
          </FormField>
          <FormField label="GST Rate">
            <Select value={String(form.gstRate)} onValueChange={(v) => set("gstRate", Number(v) as GstRate)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{GST_RATES.map((r) => <SelectItem key={r} value={String(r)}>{r}%</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={form.isActive ? "active" : "inactive"} onValueChange={(v) => set("isActive", v === "active")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </FormSection>

        <FormSection title="Pricing">
          <FormField label="MRP (₹)" required error={errors.mrp}>
            <Input type="number" min={0} value={form.mrp} onChange={(e) => set("mrp", Number(e.target.value))} />
          </FormField>
          <FormField label="Sale Price (₹)" required error={errors.salePrice}>
            <Input type="number" min={0} value={form.salePrice} onChange={(e) => set("salePrice", Number(e.target.value))} />
          </FormField>
        </FormSection>

        <FormSection title="Inventory" description="Stock quantity is managed by inventory module">
          <FormField label="Stock Quantity" helper="Use Purchases, Production, or Adjustments to update stock">
            <Input type="number" value={form.stockQty} readOnly disabled className="bg-muted" />
          </FormField>
          <FormField label="Low Stock Alert Threshold">
            <Input
              type="number"
              min={0}
              value={form.lowStockThreshold}
              onChange={(e) => set("lowStockThreshold", Number(e.target.value))}
            />
          </FormField>
        </FormSection>

        <FormActions
          onCancel={() => router.back()}
          onSave={handleSave}
          saveLabel="Save Changes"
          cancelLabel="Cancel"
        />
      </div>
    </div>
  );
}
