import { differenceInDays, parseISO, startOfDay } from "date-fns";
import type { Invoice } from "@/types";
import { getOutstandingAmount, isBillableInvoice } from "./invoiceService";

export type AgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";

export interface AgingEntry {
  invoice: Invoice;
  daysOverdue: number;
  bucket: AgingBucket;
  outstanding: number;
}

export interface AgingSummary {
  bucket: AgingBucket;
  label: string;
  count: number;
  amount: number;
}

const BUCKET_LABELS: Record<AgingBucket, string> = {
  current: "Current (Not Due)",
  "1-30": "1–30 Days",
  "31-60": "31–60 Days",
  "61-90": "61–90 Days",
  "90+": "90+ Days",
};

export function getAgingBucket(dueDate: string, today = startOfDay(new Date())): AgingBucket {
  const due = parseISO(dueDate);
  const days = differenceInDays(today, due);
  if (days <= 0) return "current";
  if (days <= 30) return "1-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

export function buildAgingReport(invoices: Invoice[]): { entries: AgingEntry[]; summary: AgingSummary[] } {
  const today = startOfDay(new Date());
  const open = invoices.filter(
    (i) => isBillableInvoice(i.status) && i.status !== "paid" && i.documentType !== "credit_note"
  );

  const entries: AgingEntry[] = open.map((inv) => {
    const daysOverdue = Math.max(0, differenceInDays(today, parseISO(inv.dueDate)));
    return {
      invoice: inv,
      daysOverdue,
      bucket: getAgingBucket(inv.dueDate, today),
      outstanding: getOutstandingAmount(inv),
    };
  });

  const buckets: AgingBucket[] = ["current", "1-30", "31-60", "61-90", "90+"];
  const summary = buckets.map((bucket) => {
    const items = entries.filter((e) => e.bucket === bucket);
    return {
      bucket,
      label: BUCKET_LABELS[bucket],
      count: items.length,
      amount: items.reduce((s, e) => s + e.outstanding, 0),
    };
  });

  return { entries, summary };
}

export function getDealerAgingSummary(
  dealerId: string,
  invoices: Invoice[]
): AgingSummary[] {
  const dealerInvoices = invoices.filter((i) => i.dealerId === dealerId);
  return buildAgingReport(dealerInvoices).summary;
}
