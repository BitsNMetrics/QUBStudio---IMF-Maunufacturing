"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { canAccessRoute } from "@/lib/rbac/permissions";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { Breadcrumbs } from "./breadcrumbs";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { HelpGuideFab } from "@/components/shared/help-guide-fab";
import { BrandedDocumentTitle } from "@/components/shared/branded-document-title";
import { useCompanyBranding } from "@/hooks/useCompanyBranding";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { session, isInitialized } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const pathname = usePathname();
  const { shortName } = useCompanyBranding();

  useEffect(() => {
    if (isInitialized && !session) router.replace("/login");
  }, [isInitialized, session, router]);

  useEffect(() => {
    if (session && !canAccessRoute(session.role, pathname)) router.replace("/dashboard");
  }, [session, pathname, router]);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  if (!isInitialized || !session) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <BrandedDocumentTitle />
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar expanded={sidebarExpanded} onExpandedChange={setSidebarExpanded} />

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="p-0 w-60">
            <Sidebar mobile />
          </SheetContent>
        </Sheet>

        <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
          <div className="lg:hidden flex shrink-0 items-center gap-2 border-b bg-card px-3 h-11">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMobileOpen(true)}>
              <Menu className="h-4 w-4" />
            </Button>
            <span className="font-semibold text-sm truncate">{shortName}</span>
          </div>

          <Header />

          <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 md:p-4">
            <Breadcrumbs />
            {children}
          </main>
          <HelpGuideFab />
        </div>
      </div>
    </>
  );
}
