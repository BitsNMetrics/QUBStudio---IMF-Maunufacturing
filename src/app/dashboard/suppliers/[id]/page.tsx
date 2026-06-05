"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActiveStatusPill, PurchaseStatusPill } from "@/components/shared/value-pill";
import { getSupplierById, getPurchases } from "@/lib/repositories";
import { getSupplierOutstanding } from "@/lib/services/purchaseService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import { AccessDenied } from "@/components/shared/access-denied";
import type { Purchase } from "@/types";

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { tick } = useDataRefresh();
  const { can } = usePermission();

  const supplier = useMemo(() => { void tick; return getSupplierById(id); }, [id, tick]);
  const purchases = useMemo(() => {
    void tick;
    return getPurchases().filter((p) => p.supplierId === id);
  }, [id, tick]);

  const outstanding = useMemo(() => getSupplierOutstanding(id, purchases), [id, purchases]);

  if (!can("purchases.view")) return <AccessDenied />;
  if (!supplier) {
    return <div className="py-16 text-center text-muted-foreground">Supplier not found</div>;
  }

  const columns: Column<Purchase>[] = [
    {
      key: "number",
      header: "PO Number",
      cell: (p) => (
        <Link href={`/dashboard/purchases/${p.id}`} className="font-medium text-primary hover:underline">
          {p.purchaseNumber}
        </Link>
      ),
    },
    {
      key: "date",
      header: "Date",
      sortValue: (p) => p.purchaseDate,
      cell: (p) => format(parseISO(p.purchaseDate), "dd MMM yyyy"),
    },
    {
      key: "status",
      header: "Status",
      cell: (p) => <PurchaseStatusPill status={p.status} />,
    },
    {
      key: "total",
      header: "Amount",
      align: "right",
      sortValue: (p) => p.grandTotal,
      cell: (p) => formatCurrency(p.grandTotal),
    },
  ];

  return (
    <div>
      <Link href="/dashboard/suppliers">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Suppliers
        </Button>
      </Link>

      <PageHeader title={supplier.name} description={`${supplier.city}, ${supplier.state}`} />

      <div className="mb-4 flex items-center gap-2">
        <ActiveStatusPill active={supplier.isActive !== false} />
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">AP Outstanding</p><p className="text-2xl font-bold">{formatCurrency(outstanding)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Purchase Orders</p><p className="text-2xl font-bold">{purchases.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Payment Terms</p><p className="text-2xl font-bold">{supplier.paymentTermsDays ?? 30} days</p></CardContent></Card>
      </div>

      <Card className="mb-4">
        <CardHeader><CardTitle className="text-base">Contact Details</CardTitle></CardHeader>
        <CardContent className="grid gap-2 text-sm md:grid-cols-2">
          <p><span className="text-muted-foreground">Contact:</span> {supplier.contactPerson}</p>
          <p><span className="text-muted-foreground">Phone:</span> {supplier.phone}</p>
          <p><span className="text-muted-foreground">Email:</span> {supplier.email}</p>
          <p><span className="text-muted-foreground">GSTIN:</span> {supplier.gstin}</p>
          <p className="md:col-span-2"><span className="text-muted-foreground">Address:</span> {supplier.address}, {supplier.city}, {supplier.state}{supplier.pincode ? ` - ${supplier.pincode}` : ""}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Purchase History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <DataTable data={purchases} columns={columns} keyExtractor={(p) => p.id} emptyTitle="No purchases yet" />
        </CardContent>
      </Card>
    </div>
  );
}
