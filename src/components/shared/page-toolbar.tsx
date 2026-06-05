"use client";

import { useEffect, useRef } from "react";
import { Search, Filter, RefreshCw, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface PageToolbarProps {
  title: string;
  description?: string;
  search?: string;
  onSearchChange?: (v: string) => void;
  searchPlaceholder?: string;
  dateRange?: React.ReactNode;
  filterPanel?: React.ReactNode;
  onRefresh?: () => void;
  onExport?: () => void;
  exportLabel?: string;
  actions?: React.ReactNode;
  primaryAction?: React.ReactNode;
  className?: string;
  meta?: React.ReactNode;
}

export function PageToolbar({
  title,
  description,
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  dateRange,
  filterPanel,
  onRefresh,
  onExport,
  exportLabel = "Export",
  actions,
  primaryAction,
  className,
  meta,
}: PageToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className={cn("mb-3 space-y-2", className)}>
      <div className="page-strip">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="shrink-0 lg:min-w-[140px]">
            <h1 className="text-sm font-semibold tracking-tight">{title}</h1>
            {description && <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{description}</p>}
          </div>

          {onSearchChange !== undefined && (
            <div className="relative flex-1 lg:max-w-md lg:mx-auto w-full">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                ref={searchRef}
                data-page-search
                className="h-8 pl-8 text-xs rounded-md bg-background"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap lg:ml-auto">
            {dateRange}
            {filterPanel && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="toolbar" size="icon" className="h-7 w-7" aria-label="Filters">
                    <Filter className="h-3.5 w-3.5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 space-y-2 p-3">
                  <p className="text-xs font-medium">Filters</p>
                  {filterPanel}
                </PopoverContent>
              </Popover>
            )}
            {onRefresh && (
              <Button variant="toolbar" size="icon" className="h-7 w-7" onClick={onRefresh} aria-label="Refresh">
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            )}
            {onExport && (
              <Button variant="toolbar" size="icon" className="h-7 w-7" onClick={onExport} aria-label={exportLabel} title={exportLabel}>
                <Download className="h-3.5 w-3.5" />
              </Button>
            )}
            {actions}
            {primaryAction}
          </div>
        </div>
      </div>
      {meta && <div className="page-strip text-[11px] text-muted-foreground py-1.5">{meta}</div>}
    </div>
  );
}
