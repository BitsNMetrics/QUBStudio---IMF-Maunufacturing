import { parseISO } from "date-fns";
import type { CreditLimitMode, Dealer, Invoice, LedgerEntry, Payment } from "@/types";
import { getInvoiceLedgerAmount, getOutstandingAmount, isBillableInvoice, isCreditNote } from "./invoiceService";

export function buildDealerLedger(
  dealer: Dealer,
  invoices: Invoice[],
  payments: Payment[]
): LedgerEntry[] {
  const entries: Omit<LedgerEntry, "balance">[] = [];

  if (dealer.openingBalance !== 0) {
    entries.push({
      id: "opening",
      date: dealer.createdAt.split("T")[0],
      type: "opening",
      reference: "OPENING",
      description: "Opening Balance",
      debit: dealer.openingBalance > 0 ? dealer.openingBalance : 0,
      credit: dealer.openingBalance < 0 ? Math.abs(dealer.openingBalance) : 0,
    });
  }

  invoices
    .filter((inv) => inv.dealerId === dealer.id && isBillableInvoice(inv.status))
    .forEach((inv) => {
      const isCn = isCreditNote(inv);
      entries.push({
        id: inv.id,
        date: inv.invoiceDate,
        type: "invoice",
        reference: inv.invoiceNumber,
        description: isCn ? `Credit Note ${inv.invoiceNumber}` : `Invoice ${inv.invoiceNumber}`,
        debit: isCn ? 0 : inv.grandTotal,
        credit: isCn ? inv.grandTotal : 0,
      });
    });

  payments
    .filter((p) => p.dealerId === dealer.id)
    .forEach((p) => {
      entries.push({
        id: p.id,
        date: p.paymentDate,
        type: "payment",
        reference: p.reference || p.mode.toUpperCase(),
        description: p.invoiceNumber
          ? `Payment for ${p.invoiceNumber}`
          : `Payment received (${p.mode})`,
        debit: 0,
        credit: p.amount,
      });
    });

  entries.sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

  let balance = 0;
  return entries.map((entry) => {
    balance += entry.debit - entry.credit;
    return { ...entry, balance };
  });
}

export function getDealerOutstanding(
  dealer: Dealer,
  invoices: Invoice[],
  payments: Payment[]
): number {
  const dealerInvoices = invoices.filter(
    (inv) => inv.dealerId === dealer.id && isBillableInvoice(inv.status)
  );
  const totalInvoiced = dealerInvoices.reduce(
    (sum, inv) => sum + getInvoiceLedgerAmount(inv),
    0
  );
  const totalPaid = payments
    .filter((p) => p.dealerId === dealer.id)
    .reduce((sum, p) => sum + p.amount, 0);
  return dealer.openingBalance + totalInvoiced - totalPaid;
}

export function getDealerInvoiceOutstanding(invoices: Invoice[]): number {
  return invoices
    .filter((inv) => isBillableInvoice(inv.status) && inv.status !== "paid")
    .reduce((sum, inv) => sum + getOutstandingAmount(inv), 0);
}

export function checkCreditLimit(
  dealer: Dealer,
  invoiceTotal: number,
  invoices: Invoice[],
  payments: Payment[],
  mode: CreditLimitMode = "warn"
): { allowed: boolean; warning?: string; outstanding: number; limit?: number } {
  if (!dealer.creditLimit || mode === "allow") {
    return { allowed: true, outstanding: getDealerOutstanding(dealer, invoices, payments) };
  }
  const outstanding = getDealerOutstanding(dealer, invoices, payments);
  const projected = outstanding + invoiceTotal;
  if (projected <= dealer.creditLimit) {
    return { allowed: true, outstanding, limit: dealer.creditLimit };
  }
  const msg = `Credit limit ₹${dealer.creditLimit.toLocaleString("en-IN")} exceeded (projected ₹${projected.toLocaleString("en-IN")})`;
  if (mode === "block") return { allowed: false, warning: msg, outstanding, limit: dealer.creditLimit };
  return { allowed: true, warning: msg, outstanding, limit: dealer.creditLimit };
}
