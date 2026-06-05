import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import type { Invoice, Payment, LedgerEntry } from "@/types";

export function exportToExcel(data: Record<string, unknown>[], filename: string, sheetName = "Report") {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  saveAs(new Blob([buf], { type: "application/octet-stream" }), `${filename}.xlsx`);
}

export function exportInvoicesToExcel(invoices: Invoice[], filename: string) {
  const data = invoices.map((inv) => ({
    "Invoice #": inv.invoiceNumber,
    Dealer: inv.dealerName,
    Date: inv.invoiceDate,
    "Due Date": inv.dueDate,
    Subtotal: inv.subtotal,
    CGST: inv.totalCgst,
    SGST: inv.totalSgst,
    IGST: inv.totalIgst,
    "Grand Total": inv.grandTotal,
    Paid: inv.amountPaid,
    Status: inv.status,
  }));
  exportToExcel(data, filename, "Sales");
}

export function exportPaymentsToExcel(payments: Payment[], filename: string) {
  const data = payments.map((p) => ({
    Date: p.paymentDate,
    Dealer: p.dealerName,
    Invoice: p.invoiceNumber || "—",
    Amount: p.amount,
    Mode: p.mode.toUpperCase(),
    Reference: p.reference || "—",
  }));
  exportToExcel(data, filename, "Payments");
}

export function exportLedgerToExcel(ledger: LedgerEntry[], dealerName: string) {
  const data = ledger.map((e) => ({
    Date: e.date,
    Reference: e.reference,
    Description: e.description,
    Debit: e.debit || "",
    Credit: e.credit || "",
    Balance: e.balance,
  }));
  exportToExcel(data, `statement_${dealerName.replace(/\s+/g, "_")}`, "Statement");
}

export function exportGstr1Summary(invoices: Invoice[], filename: string) {
  const b2b = invoices.filter((i) => i.dealerName && i.status !== "draft" && i.status !== "void" && i.documentType !== "credit_note");
  const data = b2b.map((inv) => ({
    "Invoice #": inv.invoiceNumber,
    Date: inv.invoiceDate,
    "Customer GSTIN": inv.dealerName,
    Dealer: inv.dealerName,
    Taxable: inv.subtotal,
    CGST: inv.totalCgst,
    SGST: inv.totalSgst,
    IGST: inv.totalIgst,
    Total: inv.grandTotal,
  }));
  exportToExcel(data, filename, "GSTR-1 B2B");
}

export function exportHsnSummary(invoices: Invoice[], filename: string) {
  const hsnMap = new Map<string, { hsn: string; qty: number; taxable: number; tax: number }>();
  invoices
    .filter((i) => i.status !== "draft" && i.status !== "void" && i.documentType !== "credit_note")
    .forEach((inv) => {
      inv.lineItems.forEach((li) => {
        const existing = hsnMap.get(li.hsnCode) ?? { hsn: li.hsnCode, qty: 0, taxable: 0, tax: 0 };
        existing.qty += li.quantity;
        existing.taxable += li.taxableAmount;
        existing.tax += li.cgst + li.sgst + li.igst;
        hsnMap.set(li.hsnCode, existing);
      });
    });
  const data = Array.from(hsnMap.values()).map((h) => ({
    HSN: h.hsn,
    Quantity: h.qty,
    "Taxable Value": h.taxable,
    "Tax Amount": h.tax,
  }));
  exportToExcel(data, filename, "HSN Summary");
}

export function exportPurchaseRegister(
  purchases: { purchaseNumber: string; supplierName: string; purchaseDate: string; grandTotal: number; status: string }[],
  filename: string
) {
  const data = purchases.map((p) => ({
    "PO #": p.purchaseNumber,
    Supplier: p.supplierName,
    Date: p.purchaseDate,
    Amount: p.grandTotal,
    Status: p.status,
  }));
  exportToExcel(data, filename, "Purchase Register");
}
