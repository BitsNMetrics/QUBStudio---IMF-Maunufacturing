"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { FormActions } from "@/components/shared/form-actions";
import { FormField, FormSection } from "@/components/shared/form-field";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createNewDealer } from "@/lib/repositories";
import {
  validateRequired, validatePhone, validateEmail, validatePincode, validateGSTIN,
} from "@/lib/validation";
import { usePermission } from "@/hooks/usePermission";
import type { Dealer } from "@/types";

const INDIAN_STATES = [
  "Maharashtra", "Gujarat", "Karnataka", "Rajasthan", "Madhya Pradesh",
  "Uttar Pradesh", "Delhi", "Tamil Nadu", "Telangana", "Andhra Pradesh",
];

const emptyDealer = (): Omit<Dealer, "id" | "createdAt"> => ({
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "Maharashtra",
  pincode: "",
  gstin: "",
  creditTermsDays: 60,
  creditLimit: undefined,
  openingBalance: 0,
  notes: "",
  tags: [],
  isActive: true,
});

export default function NewDealerPage() {
  const router = useRouter();
  const { can } = usePermission();

  const [form, setForm] = useState(emptyDealer());
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [tagsInput, setTagsInput] = useState("");

  if (!can("dealers.manage")) return <AccessDenied />;

  const validate = (): boolean => {
    const next: Record<string, string | null> = {
      name: validateRequired(form.name, "Dealer name"),
      contactPerson: validateRequired(form.contactPerson, "Contact person"),
      phone: validatePhone(form.phone),
      email: validateEmail(form.email),
      address: validateRequired(form.address, "Address"),
      city: validateRequired(form.city, "City"),
      pincode: validatePincode(form.pincode),
      gstin: validateGSTIN(form.gstin),
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const handleSave = () => {
    if (!validate()) {
      toast.error("Please fix the errors below");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const dealer = createNewDealer({
      ...form,
      tags: tags.length > 0 ? tags : undefined,
      notes: form.notes?.trim() || undefined,
      creditLimit: form.creditLimit && form.creditLimit > 0 ? form.creditLimit : undefined,
    });

    toast.success("Dealer created successfully");
    router.push(`/dashboard/dealers/${dealer.id}`);
  };

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: null }));
  };

  return (
    <div>
      <Link href="/dashboard/dealers">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Dealers
        </Button>
      </Link>

      <PageHeader title="Add New Dealer" description="Register a new dealer with contact, tax, and credit details" />

      <div className="mx-auto max-w-4xl space-y-6">
        <FormSection title="Contact Information" description="Primary contact and communication details">
          <FormField label="Dealer Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Shree Agro Traders" />
          </FormField>
          <FormField label="Contact Person" required error={errors.contactPerson}>
            <Input value={form.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} placeholder="Mr. Rajesh Patil" />
          </FormField>
          <FormField label="Phone" required error={errors.phone}>
            <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="9876543210" />
          </FormField>
          <FormField label="Email" required error={errors.email}>
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="contact@dealer.com" />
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

        <FormSection title="Address" description="Billing and delivery address">
          <FormField label="Address" required error={errors.address} className="md:col-span-2">
            <Textarea value={form.address} onChange={(e) => set("address", e.target.value)} rows={2} placeholder="Street address" />
          </FormField>
          <FormField label="City" required error={errors.city}>
            <Input value={form.city} onChange={(e) => set("city", e.target.value)} />
          </FormField>
          <FormField label="State">
            <Select value={form.state} onValueChange={(v) => set("state", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {INDIAN_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="PIN Code" required error={errors.pincode}>
            <Input value={form.pincode} onChange={(e) => set("pincode", e.target.value)} placeholder="411001" />
          </FormField>
        </FormSection>

        <FormSection title="Tax Details" description="GST registration information">
          <FormField label="GSTIN" required error={errors.gstin} className="md:col-span-2">
            <Input
              value={form.gstin}
              onChange={(e) => set("gstin", e.target.value.toUpperCase())}
              placeholder="27AABCT1234Z1"
              className="font-mono"
            />
          </FormField>
        </FormSection>

        <FormSection title="Credit & Terms" description="Payment terms and credit limits">
          <FormField label="Credit Terms (days)" helper="Number of days before payment is due">
            <Input
              type="number"
              min={0}
              value={form.creditTermsDays}
              onChange={(e) => set("creditTermsDays", Number(e.target.value))}
            />
          </FormField>
          <FormField label="Credit Limit (₹)" helper="Maximum outstanding allowed (optional)">
            <Input
              type="number"
              min={0}
              value={form.creditLimit ?? ""}
              onChange={(e) => set("creditLimit", e.target.value ? Number(e.target.value) : undefined)}
              placeholder="No limit"
            />
          </FormField>
          <FormField label="Opening Balance (₹)" helper="Existing balance at time of registration">
            <Input
              type="number"
              value={form.openingBalance}
              onChange={(e) => set("openingBalance", Number(e.target.value))}
            />
          </FormField>
          <FormField label="Tags" helper="Comma-separated labels, e.g. Preferred, Priority">
            <Input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Preferred, Priority delivery"
            />
          </FormField>
          <FormField label="Notes" className="md:col-span-2">
            <Textarea
              value={form.notes || ""}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              placeholder="Internal notes about this dealer..."
            />
          </FormField>
        </FormSection>

        <FormActions
          onCancel={() => router.back()}
          onSave={handleSave}
          saveLabel="Create Dealer"
          cancelLabel="Cancel"
        />
      </div>
    </div>
  );
}
