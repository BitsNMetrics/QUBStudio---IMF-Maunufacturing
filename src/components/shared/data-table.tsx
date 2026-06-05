"use client";

import { useState, useMemo } from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown, MoreHorizontal, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import { LucideIcon } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  className?: string;
  defaultVisible?: boolean;
}

export interface RowAction<T> {
  label: string;
  onClick: (row: T) => void;
  destructive?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  pageSize?: number;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: { label: string; onClick: () => void };
  onRowClick?: (row: T) => void;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  rowActions?: RowAction<T>[];
  columnVisibilityKey?: string;
  density?: "default" | "compact";
}

export function DataTable<T>({
  data, columns, keyExtractor, pageSize: defaultPageSize = 25,
  emptyIcon, emptyTitle = "No data found", emptyDescription = "Try adjusting your filters",
  emptyAction, onRowClick, selectedIds, onSelectionChange,
  rowActions, columnVisibilityKey, density = "compact",
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const defaultVisible = useMemo(() => {
    const map: Record<string, boolean> = {};
    columns.forEach((c) => { map[c.key] = c.defaultVisible !== false; });
    return map;
  }, [columns]);

  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(() => {
    if (columnVisibilityKey && typeof window !== "undefined") {
      const stored = localStorage.getItem(`cols_${columnVisibilityKey}`);
      if (stored) {
        try { return { ...defaultVisible, ...JSON.parse(stored) }; } catch { /* ignore */ }
      }
    }
    return defaultVisible;
  });

  const toggleColumn = (key: string, visible: boolean) => {
    const next = { ...visibleCols, [key]: visible };
    setVisibleCols(next);
    if (columnVisibilityKey) {
      localStorage.setItem(`cols_${columnVisibilityKey}`, JSON.stringify(next));
    }
  };

  const visibleColumns = columns.filter((c) => visibleCols[c.key] !== false);
  const cellPy = density === "compact" ? "py-1.5" : "py-2.5";

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    return [...data].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
    setPage(0);
  };

  if (data.length === 0 && emptyIcon) {
    const Icon = emptyIcon;
    return <EmptyState icon={Icon} title={emptyTitle} description={emptyDescription} actionLabel={emptyAction?.label} onAction={emptyAction?.onClick} />;
  }

  return (
    <div className="rounded-lg border bg-card overflow-hidden shadow-sm text-xs">
      {columnVisibilityKey && (
        <div className="flex justify-end border-b px-3 py-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Columns3 className="h-3.5 w-3.5" /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns.map((col) => (
                <DropdownMenuCheckboxItem
                  key={col.key}
                  checked={visibleCols[col.key] !== false}
                  onCheckedChange={(v) => toggleColumn(col.key, v)}
                >
                  {col.header}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <div className="overflow-x-auto max-h-[calc(100vh-320px)]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="border-b bg-muted/60 backdrop-blur-sm">
              {onSelectionChange && (
                <th className={cn("w-10 px-4", cellPy)}>
                  <input
                    type="checkbox"
                    checked={selectedIds?.size === data.length && data.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) onSelectionChange(new Set(data.map(keyExtractor)));
                      else onSelectionChange(new Set());
                    }}
                  />
                </th>
              )}
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 font-semibold whitespace-nowrap text-foreground",
                    cellPy,
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.sortValue && "cursor-pointer select-none hover:bg-muted",
                    col.className
                  )}
                  onClick={() => col.sortValue && toggleSort(col.key)}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {col.sortValue && (
                      sortKey === col.key
                        ? sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                        : <ChevronsUpDown className="h-3 w-3 opacity-40" />
                    )}
                  </span>
                </th>
              ))}
              {rowActions && rowActions.length > 0 && (
                <th className={cn("w-12 px-2", cellPy)} />
              )}
            </tr>
          </thead>
          <tbody>
            {paged.map((row, i) => {
              const id = keyExtractor(row);
              return (
                <tr
                  key={id}
                  className={cn(
                    "border-b transition-colors",
                    i % 2 === 1 && "bg-muted/20",
                    (onRowClick || onSelectionChange) && "hover:bg-muted/40 cursor-pointer"
                  )}
                  onClick={() => onRowClick?.(row)}
                >
                  {onSelectionChange && (
                    <td className={cn("px-4", cellPy)} onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds?.has(id)}
                        onChange={(e) => {
                          const next = new Set(selectedIds);
                          if (e.target.checked) next.add(id);
                          else next.delete(id);
                          onSelectionChange(next);
                        }}
                      />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4",
                        cellPy,
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.className
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                  {rowActions && rowActions.length > 0 && (
                    <td className={cn("px-2", cellPy)} onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {rowActions.map((action) => (
                            <DropdownMenuItem
                              key={action.label}
                              className={action.destructive ? "text-destructive focus:text-destructive" : undefined}
                              onClick={() => action.onClick(row)}
                            >
                              {action.label}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sorted.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
          <span>
            {page * pageSize + 1}–{Math.min((page + 1) * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-2">
            <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(0); }}>
              <SelectTrigger className="w-20 h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</Button>
            <span>{page + 1} / {totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
