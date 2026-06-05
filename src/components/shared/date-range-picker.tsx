"use client";

import { format, startOfMonth, endOfMonth, startOfYear, subMonths, startOfQuarter, endOfQuarter } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

export interface DateRange {
  from: Date;
  to: Date;
  label: string;
}

export type DateRangePreset = "today" | "this_month" | "last_month" | "this_quarter" | "ytd" | "all" | "custom";

export function getDateRangeFromPreset(preset: DateRangePreset, customFrom?: string, customTo?: string): DateRange {
  const now = new Date();
  switch (preset) {
    case "today":
      return { from: now, to: now, label: "Today" };
    case "this_month":
      return { from: startOfMonth(now), to: endOfMonth(now), label: format(now, "MMMM yyyy") };
    case "last_month": {
      const last = subMonths(now, 1);
      return { from: startOfMonth(last), to: endOfMonth(last), label: format(last, "MMMM yyyy") };
    }
    case "this_quarter":
      return { from: startOfQuarter(now), to: endOfQuarter(now), label: "This Quarter" };
    case "ytd":
      return { from: startOfYear(now), to: now, label: "Year to Date" };
    case "custom":
      return {
        from: customFrom ? new Date(customFrom) : startOfMonth(now),
        to: customTo ? new Date(customTo) : now,
        label: "Custom",
      };
    default:
      return { from: new Date(2020, 0, 1), to: now, label: "All Time" };
  }
}

interface DateRangePickerProps {
  preset: DateRangePreset;
  onPresetChange: (preset: DateRangePreset) => void;
  customFrom?: string;
  customTo?: string;
  onCustomFromChange?: (v: string) => void;
  onCustomToChange?: (v: string) => void;
}

export function DateRangePicker({
  preset, onPresetChange, customFrom, customTo, onCustomFromChange, onCustomToChange,
}: DateRangePickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={preset} onValueChange={(v) => onPresetChange(v as DateRangePreset)}>
        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="today">Today</SelectItem>
          <SelectItem value="this_month">This Month</SelectItem>
          <SelectItem value="last_month">Last Month</SelectItem>
          <SelectItem value="this_quarter">This Quarter</SelectItem>
          <SelectItem value="ytd">Year to Date</SelectItem>
          <SelectItem value="all">All Time</SelectItem>
          <SelectItem value="custom">Custom Range</SelectItem>
        </SelectContent>
      </Select>
      {preset === "custom" && (
        <>
          <Input type="date" className="w-36" value={customFrom} onChange={(e) => onCustomFromChange?.(e.target.value)} />
          <span className="text-muted-foreground text-sm">to</span>
          <Input type="date" className="w-36" value={customTo} onChange={(e) => onCustomToChange?.(e.target.value)} />
        </>
      )}
    </div>
  );
}
