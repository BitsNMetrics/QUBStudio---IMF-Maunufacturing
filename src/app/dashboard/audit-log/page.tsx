"use client";

import { useState, useMemo } from "react";
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, isWithinInterval } from "date-fns";
import { ScrollText } from "lucide-react";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { AccessDenied } from "@/components/shared/access-denied";
import { Badge } from "@/components/ui/badge";
import { getActivityLogs } from "@/lib/repositories";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { ActivityLog } from "@/types";

export default function AuditLogPage() {
  const { refresh, tick } = useDataRefresh();
  const { can } = usePermission();

  const [search, setSearch] = useState("");

  const logs = useMemo(() => {
    void tick;
    return getActivityLogs().sort(
      (a, b) => parseISO(b.timestamp).getTime() - parseISO(a.timestamp).getTime()
    );
  }, [tick]);

  const stats = useMemo(() => {
    const now = new Date();
    const today = { start: startOfDay(now), end: endOfDay(now) };
    const week = { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    const todayCount = logs.filter((l) => isWithinInterval(parseISO(l.timestamp), today)).length;
    const weekCount = logs.filter((l) => isWithinInterval(parseISO(l.timestamp), week)).length;
    return { total: logs.length, today: todayCount, week: weekCount };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (log) =>
        log.userName.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        (log.details || "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  const columns: Column<ActivityLog>[] = [
    {
      key: "timestamp",
      header: "Timestamp",
      sortValue: (log) => parseISO(log.timestamp).getTime(),
      cell: (log) => (
        <span className="whitespace-nowrap">
          {format(parseISO(log.timestamp), "dd MMM yyyy HH:mm")}
        </span>
      ),
    },
    {
      key: "user",
      header: "User",
      sortValue: (log) => log.userName,
      cell: (log) => <span className="font-medium">{log.userName}</span>,
    },
    {
      key: "entityType",
      header: "Entity Type",
      sortValue: (log) => log.entityType,
      cell: (log) => (
        <Badge variant="outline" className="capitalize font-normal">
          {log.entityType}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      sortValue: (log) => log.action,
      cell: (log) => (
        <span className="capitalize">{log.action.replace(/_/g, " ")}</span>
      ),
    },
    {
      key: "details",
      header: "Details",
      cell: (log) => (
        <span className="text-muted-foreground">{log.details || "—"}</span>
      ),
    },
  ];

  if (!can("audit.view")) return <AccessDenied />;

  return (
    <div>
      <PageToolbar
        title="Audit Log"
        description={`${logs.length} activity events recorded`}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by user, entity, action, details..."
        onRefresh={refresh}
      />

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <StatCard title="Total Events" value={String(stats.total)} icon={ScrollText} />
        <StatCard title="This Week" value={String(stats.week)} icon={ScrollText} />
        <StatCard title="Today" value={String(stats.today)} icon={ScrollText} />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(log) => log.id}
        columnVisibilityKey="audit-log"
        emptyIcon={ScrollText}
        emptyTitle="No activity found"
        emptyDescription="Try adjusting your search or perform actions in the app to generate logs"
      />
    </div>
  );
}
