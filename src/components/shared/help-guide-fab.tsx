"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useCompanyBranding } from "@/hooks/useCompanyBranding";
import { HelpGuidePanel } from "@/components/shared/help-guide-panel";

export function HelpGuideFab() {
  const [open, setOpen] = useState(false);
  const { shortName } = useCompanyBranding();

  return (
    <>
      <Button
        type="button"
        size="icon"
        className="fixed bottom-4 right-4 z-50 h-11 w-11 rounded-full shadow-lg"
        onClick={() => setOpen(true)}
        aria-label="Open user guide"
        title="User Guide"
      >
        <BookOpen className="h-5 w-5" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-4 pt-10">
          <div className="shrink-0 mb-3">
            <h2 className="text-base font-semibold">{shortName} — User Guide</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Operational guide for demos and day-to-day use. Download PDF for offline reference.
            </p>
          </div>
          <HelpGuidePanel className="flex-1 min-h-0" />
        </SheetContent>
      </Sheet>
    </>
  );
}
