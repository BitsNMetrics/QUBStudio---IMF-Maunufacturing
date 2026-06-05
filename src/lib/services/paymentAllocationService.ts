import { parseISO } from "date-fns";
import type { Invoice, Payment, PaymentAllocation } from "@/types";
import { getOutstandingAmount, isBillableInvoice } from "./invoiceService";

export function getOpenInvoicesForDealer(dealerId: string, invoices: Invoice[]): Invoice[] {
  return invoices
    .filter(
      (inv) =>
        inv.dealerId === dealerId &&
        isBillableInvoice(inv.status) &&
        inv.status !== "paid" &&
        inv.documentType !== "credit_note"
    )
    .sort((a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime());
}

export function allocatePaymentFIFO(
  amount: number,
  openInvoices: Invoice[]
): PaymentAllocation[] {
  const allocations: PaymentAllocation[] = [];
  let remaining = amount;

  for (const inv of openInvoices) {
    if (remaining <= 0) break;
    const outstanding = getOutstandingAmount(inv);
    if (outstanding <= 0) continue;
    const alloc = Math.min(remaining, outstanding);
    allocations.push({ invoiceId: inv.id, invoiceNumber: inv.invoiceNumber, amount: alloc });
    remaining -= alloc;
  }

  return allocations;
}

export function getDealerTotalOutstanding(dealerId: string, invoices: Invoice[]): number {
  return getOpenInvoicesForDealer(dealerId, invoices).reduce(
    (sum, inv) => sum + getOutstandingAmount(inv),
    0
  );
}

export function validatePaymentAmount(
  amount: number,
  dealerOutstanding: number,
  allowOverpayment = false
): { valid: boolean; error?: string } {
  if (amount <= 0) return { valid: false, error: "Amount must be greater than 0" };
  if (!allowOverpayment && amount > dealerOutstanding + 0.01) {
    return { valid: false, error: `Amount exceeds outstanding balance of ₹${dealerOutstanding.toFixed(2)}` };
  }
  return { valid: true };
}

export function sumAllocations(allocations: PaymentAllocation[]): number {
  return allocations.reduce((s, a) => s + a.amount, 0);
}

function getInvoiceOutstandingForPayment(
  invoice: Invoice,
  payments: Payment[],
  excludePaymentId?: string
): number {
  let paid = 0;
  payments.forEach((p) => {
    if (p.id === excludePaymentId) return;
    if (p.allocations) {
      p.allocations.forEach((a) => {
        if (a.invoiceId === invoice.id) paid += a.amount;
      });
    } else if (p.invoiceId === invoice.id) {
      paid += p.amount;
    }
  });
  return Math.max(0, invoice.grandTotal - paid);
}

export function validatePaymentAllocations(
  payment: Payment,
  invoices: Invoice[],
  payments: Payment[],
  excludePaymentId?: string
): { valid: boolean; error?: string } {
  const allocations: PaymentAllocation[] =
    payment.allocations ??
    (payment.invoiceId
      ? [{ invoiceId: payment.invoiceId, invoiceNumber: payment.invoiceNumber ?? "", amount: payment.amount }]
      : []);

  if (allocations.length === 0) {
    return { valid: false, error: "Payment must have at least one allocation" };
  }

  const allocSum = sumAllocations(allocations);
  if (Math.abs(allocSum - payment.amount) > 0.01) {
    return { valid: false, error: "Allocation total must equal payment amount" };
  }

  for (const alloc of allocations) {
    const invoice = invoices.find((i) => i.id === alloc.invoiceId);
    if (!invoice) return { valid: false, error: `Invoice ${alloc.invoiceNumber || alloc.invoiceId} not found` };
    if (invoice.dealerId !== payment.dealerId) {
      return { valid: false, error: "All invoices must belong to the same dealer" };
    }
    if (!isBillableInvoice(invoice.status) || invoice.documentType === "credit_note") {
      return { valid: false, error: `Invoice ${invoice.invoiceNumber} is not eligible for payment` };
    }
    const outstanding = getInvoiceOutstandingForPayment(invoice, payments, excludePaymentId);
    if (alloc.amount > outstanding + 0.01) {
      return {
        valid: false,
        error: `Allocation for ${invoice.invoiceNumber} (₹${alloc.amount.toFixed(2)}) exceeds outstanding (₹${outstanding.toFixed(2)})`,
      };
    }
  }

  return { valid: true };
}
