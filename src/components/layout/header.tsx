"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { useAuthStore } from "@/stores/authStore";
import { getInvoices, getProducts } from "@/lib/repositories";
import { GlobalSearchCommand } from "@/components/shared/global-search-command";
import { formatCurrency } from "@/lib/utils";

export function Header() {
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const notifications = useMemo(() => {
    const overdue = getInvoices().filter((i) => i.status === "overdue");
    const lowStock = getProducts().filter((p) => p.isActive && p.stockQty <= p.lowStockThreshold && p.stockQty > 0);
    return { overdue, lowStock };
  }, []);

  const totalAlerts = notifications.overdue.length + notifications.lowStock.length;

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("tanay_agro_theme", isDark ? "dark" : "light");
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-10 items-center justify-end gap-1.5 border-b bg-card px-3 md:px-4">
      <GlobalSearchCommand />

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="toolbar" size="icon" className="h-7 w-7 relative" aria-label="Notifications">
            <Bell className="h-3.5 w-3.5" />
            {totalAlerts > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-destructive px-0.5 text-[8px] font-bold text-destructive-foreground">
                {totalAlerts > 9 ? "9+" : totalAlerts}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-0">
          <div className="border-b px-3 py-2">
            <p className="text-xs font-semibold">Notifications</p>
            <p className="text-[10px] text-muted-foreground">{totalAlerts} alert{totalAlerts !== 1 ? "s" : ""}</p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {totalAlerts === 0 && (
              <p className="p-4 text-center text-xs text-muted-foreground">No alerts</p>
            )}
            {notifications.overdue.map((inv) => (
              <Link
                key={inv.id}
                href={`/dashboard/invoices/${inv.id}`}
                className="block border-b px-3 py-2 text-xs hover:bg-muted"
              >
                <span className="font-medium text-destructive">Overdue</span> · {inv.invoiceNumber}
                <p className="text-muted-foreground">{inv.dealerName} · {formatCurrency(inv.grandTotal - inv.amountPaid)} due</p>
              </Link>
            ))}
            {notifications.lowStock.slice(0, 5).map((p) => (
              <Link
                key={p.id}
                href={`/dashboard/products/${p.id}`}
                className="block border-b px-3 py-2 text-xs hover:bg-muted"
              >
                <span className="font-medium text-amber-600">Low stock</span> · {p.name}
                <p className="text-muted-foreground">{p.stockQty} {p.unit} remaining</p>
              </Link>
            ))}
          </div>
          {notifications.lowStock.length > 5 && (
            <Link href="/dashboard/inventory" className="block px-3 py-2 text-center text-[10px] text-primary hover:underline">
              View all in Inventory
            </Link>
          )}
        </PopoverContent>
      </Popover>

      <Badge variant="secondary" className="capitalize hidden sm:inline-flex text-[10px] h-5">{session?.role}</Badge>

      <Button variant="toolbar" size="icon" className="h-7 w-7" onClick={toggleTheme} aria-label="Toggle theme">
        <Sun className="h-3.5 w-3.5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      </Button>

      <Button variant="toolbar" size="icon" className="h-7 w-7" onClick={handleLogout} aria-label="Logout">
        <LogOut className="h-3.5 w-3.5" />
      </Button>
    </header>
  );
}
