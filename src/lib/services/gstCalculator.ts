import type { GstRate, InvoiceLineItem } from "@/types";

export interface LineItemInput {
  productId: string;
  productName: string;
  hsnCode: string;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent?: number;
  gstRate: GstRate;
}

export function isSameState(companyState: string, dealerState: string): boolean {
  return companyState.trim().toLowerCase() === dealerState.trim().toLowerCase();
}

export function calculateLineItem(
  input: LineItemInput,
  companyState: string,
  dealerState: string
): InvoiceLineItem {
  const gross = input.quantity * input.rate;
  const discount = input.discountPercent ? gross * (input.discountPercent / 100) : 0;
  const taxableAmount = round(gross - discount);
  const gstAmount = round((taxableAmount * input.gstRate) / 100);
  const sameState = isSameState(companyState, dealerState);

  const cgst = sameState ? round(gstAmount / 2) : 0;
  const sgst = sameState ? round(gstAmount / 2) : 0;
  const igst = sameState ? 0 : gstAmount;

  return {
    id: `${input.productId}-${Date.now()}`,
    productId: input.productId,
    productName: input.productName,
    hsnCode: input.hsnCode,
    unit: input.unit,
    quantity: input.quantity,
    rate: input.rate,
    discountPercent: input.discountPercent,
    gstRate: input.gstRate,
    taxableAmount,
    cgst,
    sgst,
    igst,
    total: round(taxableAmount + cgst + sgst + igst),
  };
}

export function calculateInvoiceTotals(lineItems: InvoiceLineItem[], freightCharges = 0) {
  const base = lineItems.reduce(
    (acc, item) => ({
      subtotal: acc.subtotal + item.taxableAmount,
      totalCgst: acc.totalCgst + item.cgst,
      totalSgst: acc.totalSgst + item.sgst,
      totalIgst: acc.totalIgst + item.igst,
      grandTotal: acc.grandTotal + item.total,
      discountTotal: acc.discountTotal + lineItemDiscount(item),
    }),
    { subtotal: 0, totalCgst: 0, totalSgst: 0, totalIgst: 0, grandTotal: 0, discountTotal: 0 }
  );
  const freight = round(freightCharges);
  return {
    ...base,
    subtotal: round(base.subtotal),
    totalCgst: round(base.totalCgst),
    totalSgst: round(base.totalSgst),
    totalIgst: round(base.totalIgst),
    discountTotal: round(base.discountTotal),
    freightCharges: freight,
    grandTotal: round(base.grandTotal + freight),
  };
}

function lineItemDiscount(item: InvoiceLineItem): number {
  if (!item.discountPercent) return 0;
  return round(item.quantity * item.rate * (item.discountPercent / 100));
}

export function amountInWords(amount: number): string {
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function convertHundreds(n: number): string {
    let str = "";
    if (n >= 100) {
      str += ones[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n >= 20) {
      str += tens[Math.floor(n / 10)] + " ";
      n %= 10;
    }
    if (n > 0) str += ones[n] + " ";
    return str;
  }

  if (amount === 0) return "Zero Rupees Only";

  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  let result = "";
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const hundred = rupees % 1000;

  if (crore) result += convertHundreds(crore) + "Crore ";
  if (lakh) result += convertHundreds(lakh) + "Lakh ";
  if (thousand) result += convertHundreds(thousand) + "Thousand ";
  if (hundred) result += convertHundreds(hundred);

  result = result.trim() + " Rupees";
  if (paise) result += ` and ${convertHundreds(paise).trim()} Paise`;
  return result + " Only";
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
