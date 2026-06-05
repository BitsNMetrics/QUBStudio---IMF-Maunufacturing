"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getDealers, getInvoices, getPayments } from "@/lib/repositories";
import { getDealerOutstanding } from "@/lib/services/ledgerService";
import { formatCurrency } from "@/lib/utils";
import { useDataRefresh } from "@/hooks/useDataRefresh";

const MAX_COMPARE = 4;

interface CompareStats {
  dealer: ReturnType<typeof getDealers>[number];
  outstanding: number;
  invoiceCount: number;
  totalSales: number;
}

export default function CompareDealersPage() {
  const { tick } = useDataRefresh();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { dealers, statsMap } = useMemo(() => {
    void tick;
    const allDealers = getDealers();
    const invoices = getInvoices();
    const payments = getPayments();

    const map = new Map<string, CompareStats>();
    allDealers.forEach((d) => {
      const dealerInvoices = invoices.filter((i) => i.dealerId === d.id && i.status !== "draft");
      map.set(d.id, {
        dealer: d,
        outstanding: getDealerOutstanding(d, invoices, payments),
        invoiceCount: dealerInvoices.length,
        totalSales: dealerInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0),
      });
    });

    return { dealers: allDealers, statsMap: map };
  }, [tick]);

  const selectedStats = selectedIds
    .map((id) => statsMap.get(id))
    .filter((s): s is CompareStats => !!s);

  const availableDealers = dealers.filter((d) => !selectedIds.includes(d.id));

  const addDealer = (id: string) => {
    if (selectedIds.length >= MAX_COMPARE || selectedIds.includes(id)) return;
    setSelectedIds([...selectedIds, id]);
  };

  const removeDealer = (id: string) => {
    setSelectedIds(selectedIds.filter((sid) => sid !== id));
  };

  const rows: { label: string; render: (s: CompareStats) => React.ReactNode }[] = [
    { label: "Outstanding", render: (s) => <span className="font-medium">{formatCurrency(s.outstanding)}</span> },
    { label: "Invoice Count", render: (s) => s.invoiceCount },
    { label: "Total Sales", render: (s) => formatCurrency(s.totalSales) },
    {
      label: "Credit Terms",
      render: (s) => (
        <div>
          <p>{s.dealer.creditTermsDays} days</p>
          {s.dealer.creditLimit != null && (
            <p className="text-xs text-muted-foreground">Limit {formatCurrency(s.dealer.creditLimit)}</p>
          )}
        </div>
      ),
    },
    {
      label: "Status",
      render: (s) => (
        <Badge variant={s.dealer.isActive ? "success" : "secondary"}>
          {s.dealer.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    { label: "Location", render: (s) => `${s.dealer.city}, ${s.dealer.state}` },
    { label: "GSTIN", render: (s) => <span className="font-mono text-xs">{s.dealer.gstin}</span> },
  ];

  return (
    <div>
      <Link href="/dashboard/dealers">
        <Button variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to Dealers
        </Button>
      </Link>

      <PageHeader
        title="Compare Dealers"
        description={`Select up to ${MAX_COMPARE} dealers for side-by-side comparison`}
      />

      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            {selectedIds.map((id) => {
              const d = dealers.find((dealer) => dealer.id === id);
              if (!d) return null;
              return (
                <Badge key={id} variant="secondary" className="gap-1 pr-1 py-1.5">
                  {d.name}
                  <button onClick={() => removeDealer(id)} className="ml-1 hover:text-destructive">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              );
            })}
            {selectedIds.length < MAX_COMPARE && (
              <Select onValueChange={addDealer}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Add dealer to compare..." />
                </SelectTrigger>
                <SelectContent>
                  {availableDealers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {selectedIds.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>Clear all</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {selectedStats.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <p>Select at least one dealer above to start comparing</p>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium w-40">Metric</th>
                  {selectedStats.map((s) => (
                    <th key={s.dealer.id} className="px-4 py-3 text-left font-medium min-w-[180px]">
                      <Link href={`/dashboard/dealers/${s.dealer.id}`} className="hover:underline">
                        {s.dealer.name}
                      </Link>
                      <p className="text-xs font-normal text-muted-foreground">{s.dealer.contactPerson}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="border-b hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium text-muted-foreground">{row.label}</td>
                    {selectedStats.map((s) => (
                      <td key={s.dealer.id} className="px-4 py-3">{row.render(s)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
