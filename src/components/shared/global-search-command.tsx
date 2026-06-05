"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getDealers, getInvoices, getProducts } from "@/lib/repositories";
import { isBillableInvoice } from "@/lib/services/invoiceService";
import { formatCurrency } from "@/lib/utils";

export function GlobalSearchCommand() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const dealers = useMemo(() => getDealers(), [open]);
  const products = useMemo(() => getProducts(), [open]);
  const invoices = useMemo(() => getInvoices().filter((i) => isBillableInvoice(i.status)), [open]);

  const q = query.toLowerCase().trim();
  const results = useMemo(() => {
    if (!q) return { dealers: [], products: [], invoices: [] };
    return {
      dealers: dealers.filter((d) => d.name.toLowerCase().includes(q) || d.city.toLowerCase().includes(q)).slice(0, 5),
      products: products.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)).slice(0, 5),
      invoices: invoices.filter((i) => i.invoiceNumber.toLowerCase().includes(q) || i.dealerName.toLowerCase().includes(q)).slice(0, 5),
    };
  }, [q, dealers, products, invoices]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <>
      <button
        type="button"
        className="hidden md:flex h-7 items-center gap-1.5 rounded-md border bg-background px-2 text-[11px] text-muted-foreground hover:bg-muted"
        onClick={() => setOpen(true)}
      >
        <Search className="h-3 w-3" />
        Search
        <kbd className="pointer-events-none hidden lg:inline-flex h-4 select-none items-center rounded border bg-muted px-1 font-mono text-[9px]">
          ⌘K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 gap-0">
          <DialogHeader className="p-3 pb-0">
            <DialogTitle className="sr-only">Global search</DialogTitle>
            <Input
              autoFocus
              placeholder="Search dealers, products, invoices..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9"
            />
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto p-2 text-sm">
            {q && results.dealers.length === 0 && results.products.length === 0 && results.invoices.length === 0 && (
              <p className="p-4 text-center text-muted-foreground text-xs">No results found</p>
            )}
            {results.dealers.length > 0 && (
              <div className="mb-2">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">Dealers</p>
                {results.dealers.map((d) => (
                  <button key={d.id} type="button" className="w-full rounded-md px-2 py-1.5 text-left hover:bg-muted" onClick={() => navigate(`/dashboard/dealers/${d.id}`)}>
                    {d.name} <span className="text-xs text-muted-foreground">· {d.city}</span>
                  </button>
                ))}
              </div>
            )}
            {results.products.length > 0 && (
              <div className="mb-2">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">Products</p>
                {results.products.map((p) => (
                  <button key={p.id} type="button" className="w-full rounded-md px-2 py-1.5 text-left hover:bg-muted" onClick={() => navigate(`/dashboard/products/${p.id}`)}>
                    {p.name} <span className="text-xs text-muted-foreground">· {p.stockQty} {p.unit}</span>
                  </button>
                ))}
              </div>
            )}
            {results.invoices.length > 0 && (
              <div>
                <p className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">Invoices</p>
                {results.invoices.map((i) => (
                  <button key={i.id} type="button" className="w-full rounded-md px-2 py-1.5 text-left hover:bg-muted" onClick={() => navigate(`/dashboard/invoices/${i.id}`)}>
                    {i.invoiceNumber} <span className="text-xs text-muted-foreground">· {i.dealerName} · {formatCurrency(i.grandTotal)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
