import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DataRefreshProvider } from "@/contexts/data-refresh-context";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataRefreshProvider>
      <DashboardShell>{children}</DashboardShell>
    </DataRefreshProvider>
  );
}
