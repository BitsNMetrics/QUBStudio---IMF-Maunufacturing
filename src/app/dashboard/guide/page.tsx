"use client";

import { PageHeader } from "@/components/shared/page-header";
import { HelpGuidePanel } from "@/components/shared/help-guide-panel";
import { Card, CardContent } from "@/components/ui/card";

export default function GuidePage() {
  return (
    <div>
      <PageHeader
        title="User Guide"
        description="Complete operational reference for Tanay Agro IMS demos and daily use"
      />
      <Card className="min-h-[calc(100vh-12rem)]">
        <CardContent className="p-4 h-[calc(100vh-14rem)]">
          <HelpGuidePanel className="h-full" />
        </CardContent>
      </Card>
    </div>
  );
}
