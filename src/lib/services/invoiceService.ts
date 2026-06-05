import { addDays, format, isBefore, parseISO, startOfDay } from "date-fns";
import type { Invoice, InvoiceStatus } from "@/types";

export function getFiscalYear(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month >= 3) {
    return `${year}-${String(year + 1).slice(2)}`;
  }
  return `${year - 1}-${String(year).slice(2)}`;
}

export function generateInvoiceNumber(prefix: string, sequence: number, date: Date = new Date()): string {
  const fy = getFiscalYear(date);
  return `${prefix}/${fy}/${String(sequence).padStart(4, "0")}`;
}

export function computeDueDate(invoiceDate: string, creditDays: number): string {
  return format(addDays(parseISO(invoiceDate), creditDays), "yyyy-MM-dd");
}

export function resolveInvoiceStatus(
  grandTotal: number,
  amountPaid: number,
  dueDate: string,
  currentStatus: InvoiceStatus
): InvoiceStatus {
  if (currentStatus === "draft" || currentStatus === "void" || currentStatus === "cancelled") return currentStatus;
  if (amountPaid >= grandTotal) return "paid";
  if (amountPaid > 0) {
    const overdue = isBefore(parseISO(dueDate), startOfDay(new Date()));
    return overdue ? "overdue" : "partial";
  }
  const overdue = isBefore(parseISO(dueDate), startOfDay(new Date()));
  if (overdue) return "overdue";
  return "sent";
}

export function isBillableInvoice(status: InvoiceStatus): boolean {
  return status !== "draft" && status !== "void" && status !== "cancelled";
}

export function isCreditNote(invoice: Invoice): boolean {
  return invoice.documentType === "credit_note";
}

export function getInvoiceLedgerAmount(invoice: Invoice): number {
  return isCreditNote(invoice) ? -invoice.grandTotal : invoice.grandTotal;
}

export function getOutstandingAmount(invoice: Invoice): number {
  if (!isBillableInvoice(invoice.status)) return 0;
  if (isCreditNote(invoice)) return Math.max(0, invoice.grandTotal - invoice.amountPaid);
  return Math.max(0, invoice.grandTotal - invoice.amountPaid);
}


export function sortInvoicesByDate(invoices: Invoice[]): Invoice[] {
  return [...invoices].sort(
    (a, b) => parseISO(b.invoiceDate).getTime() - parseISO(a.invoiceDate).getTime()
  );
}
