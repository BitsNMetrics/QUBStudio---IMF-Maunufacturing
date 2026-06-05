import { ShieldX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <ShieldX className="h-12 w-12 text-muted-foreground mb-4" />
      <h2 className="text-lg font-semibold">Access Denied</h2>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm">You don&apos;t have permission to view this page.</p>
      <Link href="/dashboard"><Button className="mt-4" variant="outline">Back to Dashboard</Button></Link>
    </div>
  );
}
