"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, Package, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getInvoices, getProducts } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import { getOutstandingAmount } from "@/lib/services/invoiceService";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { cn } from "@/lib/utils";

export function FloatingInsightWidget() {
  const { tick } = useDataRefresh();
  const [collapsed, setCollapsed] = useState(false);

  const { overdueInvoices, lowStockProducts } = useMemo(() => {
    void tick;
    const invoices = getInvoices().filter((i) => i.status === "overdue");
    const products = getProducts().filter((p) => p.isActive && p.stockQty <= p.lowStockThreshold);
    return { overdueInvoices: invoices.slice(0, 5), lowStockProducts: products.slice(0, 5) };
  }, [tick]);

  if (overdueInvoices.length === 0 && lowStockProducts.length === 0) return null;

  const maxOutstanding = Math.max(...overdueInvoices.map((i) => getOutstandingAmount(i)), 1);

  return (
    <div className="fixed bottom-6 right-6 z-40 w-80 hidden lg:block">
      <Card className="shadow-lg border-primary/20">
        <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
          <CardTitle className="text-sm font-semibold">Alerts Overview</CardTitle>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </CardHeader>
        {!collapsed && (
          <CardContent className="px-4 pb-4 space-y-4 max-h-64 overflow-y-auto">
            {overdueInvoices.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <span className="text-xs font-medium text-muted-foreground">Overdue Invoices</span>
                </div>
                <div className="space-y-2">
                  {overdueInvoices.map((inv) => {
                    const out = getOutstandingAmount(inv);
                    const pct = Math.min(100, (out / maxOutstanding) * 100);
                    return (
                      <Link key={inv.id} href={`/dashboard/invoices/${inv.id}`} className="block group">
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="font-mono group-hover:text-primary">{inv.invoiceNumber}</span>
                          <span className="font-medium">{formatCurrency(out)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
            {lowStockProducts.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Package className="h-4 w-4 text-primary" />
                  <span className="text-xs font-medium text-muted-foreground">Low Stock</span>
                </div>
                <div className="space-y-2">
                  {lowStockProducts.map((p) => {
                    const pct = p.lowStockThreshold > 0 ? Math.min(100, (p.stockQty / p.lowStockThreshold) * 100) : 0;
                    return (
                      <Link key={p.id} href={`/dashboard/products/${p.id}`} className="block group">
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="truncate group-hover:text-primary">{p.name}</span>
                          <span>{p.stockQty} / {p.lowStockThreshold}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className={cn("h-full rounded-full", pct < 50 ? "bg-red-500" : "bg-amber-500")} style={{ width: `${pct}%` }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
