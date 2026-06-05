"use client";

import { useState, useMemo } from "react";
import { Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterBar, type FilterChip } from "@/components/shared/filter-bar";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getSuppliers, saveSupplier, deleteSupplier, createNewSupplier } from "@/lib/repositories";
import {
  validateRequired, validatePhone, validateEmail, validateGSTIN,
} from "@/lib/validation";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { Supplier } from "@/types";

const INDIAN_STATES = [
  "Maharashtra", "Gujarat", "Karnataka", "Rajasthan", "Madhya Pradesh",
  "Uttar Pradesh", "Delhi", "Tamil Nadu", "Telangana", "Andhra Pradesh",
];

const emptySupplier = (): Omit<Supplier, "id" | "createdAt"> => ({
  name: "", contactPerson: "", phone: "", email: "",
  address: "", city: "", state: "Maharashtra", gstin: "",
});

export default function SuppliersPage() {
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();
  const canManage = can("purchases.manage");

  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(emptySupplier());
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const suppliers = useMemo(() => { void tick; return getSuppliers(); }, [tick]);

  const states = useMemo(() => {
    const unique = new Set(suppliers.map((s) => s.state));
    return Array.from(unique).sort();
  }, [suppliers]);

  const filtered = useMemo(() => {
    return suppliers.filter((s) => {
      const q = search.toLowerCase();
      const matchSearch =
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.gstin.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q);
      const matchState = stateFilter === "all" || s.state === stateFilter;
      return matchSearch && matchState;
    });
  }, [suppliers, search, stateFilter]);

  const activeFilters: FilterChip[] = useMemo(() => {
    if (stateFilter === "all") return [];
    return [{ key: "state", label: "State", value: stateFilter }];
  }, [stateFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptySupplier());
    setErrors({});
    setDialogOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setForm({ ...s });
    setErrors({});
    setDialogOpen(true);
  };

  const validate = (): boolean => {
    const next: Record<string, string | null> = {
      name: validateRequired(form.name, "Supplier name"),
      contactPerson: validateRequired(form.contactPerson, "Contact person"),
      phone: validatePhone(form.phone),
      email: validateEmail(form.email),
      address: validateRequired(form.address, "Address"),
      city: validateRequired(form.city, "City"),
      gstin: validateGSTIN(form.gstin),
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const handleSave = () => {
    if (!canManage) return;
    if (!validate()) {
      toast.error("Please fix the errors below");
      return;
    }
    if (editing) {
      saveSupplier({ ...editing, ...form });
      toast.success("Supplier updated");
    } else {
      createNewSupplier(form);
      toast.success("Supplier created");
    }
    setDialogOpen(false);
    refresh();
  };

  const handleDelete = () => {
    if (!deleteId) return;
    const result = deleteSupplier(deleteId);
    if (!result.ok) {
      toast.error(result.error);
      setDeleteId(null);
      return;
    }
    toast.success("Supplier deleted");
    setDeleteId(null);
    refresh();
  };

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: null }));
  };

  const columns: Column<Supplier>[] = [
    {
      key: "name",
      header: "Supplier",
      sortValue: (s) => s.name,
      cell: (s) => (
        <div>
          <p className="font-medium">{s.name}</p>
          <p className="text-xs text-muted-foreground">{s.contactPerson}</p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      sortValue: (s) => `${s.city} ${s.state}`,
      cell: (s) => <span className="text-muted-foreground">{s.city}, {s.state}</span>,
    },
    {
      key: "phone",
      header: "Phone",
      cell: (s) => s.phone,
    },
    {
      key: "gstin",
      header: "GSTIN",
      sortValue: (s) => s.gstin,
      cell: (s) => <span className="font-mono text-xs">{s.gstin}</span>,
    },
  ];

  const rowActions = canManage ? [
    { label: "Edit", onClick: (s: Supplier) => openEdit(s) },
    { label: "Delete", onClick: (s: Supplier) => setDeleteId(s.id), destructive: true },
  ] : [];

  if (!can("purchases.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Suppliers"
        description={`${suppliers.length} suppliers registered`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search suppliers by name, city, GSTIN..."
        onRefresh={refresh}
        filterPanel={
          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="State" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              {states.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              {INDIAN_STATES.filter((s) => !states.includes(s)).map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        primaryAction={
          canManage ? (
            <Button variant="toolbarPrimary" onClick={openCreate}><Plus className="h-4 w-4" /> Add Supplier</Button>
          ) : undefined
        }
      />

      <FilterBar
        className="mb-4"
        activeFilters={activeFilters}
        onRemoveFilter={() => setStateFilter("all")}
        onClearAll={() => { setStateFilter("all"); setSearch(""); }}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(s) => s.id}
        columnVisibilityKey="suppliers"
        rowActions={rowActions}
        emptyIcon={Truck}
        emptyTitle="No suppliers found"
        emptyDescription="Add suppliers to record purchases"
        emptyAction={canManage ? { label: "Add Supplier", onClick: openCreate } : undefined}
        onRowClick={canManage ? (s) => openEdit(s) : undefined}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Supplier" : "Add Supplier"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Supplier Name" required error={errors.name} className="md:col-span-2">
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
            </FormField>
            <FormField label="Contact Person" required error={errors.contactPerson}>
              <Input value={form.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} />
            </FormField>
            <FormField label="Phone" required error={errors.phone}>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </FormField>
            <FormField label="Email" required error={errors.email} className="md:col-span-2">
              <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </FormField>
            <FormField label="Address" required error={errors.address} className="md:col-span-2">
              <Textarea value={form.address} onChange={(e) => set("address", e.target.value)} rows={2} />
            </FormField>
            <FormField label="City" required error={errors.city}>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} />
            </FormField>
            <FormField label="State">
              <Select value={form.state} onValueChange={(v) => set("state", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{INDIAN_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="GSTIN" required error={errors.gstin} className="md:col-span-2">
              <Input value={form.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase())} className="font-mono" />
            </FormField>
          </div>
          <Button onClick={handleSave} className="w-full">{editing ? "Update" : "Create"} Supplier</Button>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Supplier"
        description="This will permanently remove the supplier. Existing purchase records will remain."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
