import type { Purchase } from "@/types";
import { getFiscalYear } from "./invoiceService";

export function generatePurchaseNumber(prefix: string, sequence: number, date: Date = new Date()): string {
  const fy = getFiscalYear(date);
  return `${prefix}/${fy}/${String(sequence).padStart(4, "0")}`;
}

export function generateQuotationNumber(prefix: string, sequence: number, date: Date = new Date()): string {
  const fy = getFiscalYear(date);
  return `QT/${prefix}/${fy}/${String(sequence).padStart(4, "0")}`;
}

export function generateChallanNumber(prefix: string, sequence: number, date: Date = new Date()): string {
  const fy = getFiscalYear(date);
  return `DC/${prefix}/${fy}/${String(sequence).padStart(4, "0")}`;
}

export function generateCreditNoteNumber(prefix: string, sequence: number, date: Date = new Date()): string {
  const fy = getFiscalYear(date);
  return `CN/${prefix}/${fy}/${String(sequence).padStart(4, "0")}`;
}

export function getSupplierOutstanding(
  supplierId: string,
  purchases: Purchase[]
): number {
  return purchases
    .filter((p) => p.supplierId === supplierId && p.status === "received")
    .reduce((sum, p) => sum + p.grandTotal, 0);
}
