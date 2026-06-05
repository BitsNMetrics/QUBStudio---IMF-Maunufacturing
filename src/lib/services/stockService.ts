import type { InvoiceLineItem, StockMovement, StockMovementType, StockWarningMode } from "@/types";
import { generateId } from "@/lib/utils";

export function checkStockAvailability(
  productId: string,
  requestedQty: number,
  getStock: (id: string) => number
): { available: number; sufficient: boolean; shortfall: number } {
  const available = getStock(productId);
  return {
    available,
    sufficient: available >= requestedQty,
    shortfall: Math.max(0, requestedQty - available),
  };
}

export function createStockMovement(
  productId: string,
  productName: string,
  type: StockMovementType,
  quantity: number,
  reference: string,
  date: string,
  notes?: string
): StockMovement {
  return {
    id: generateId(),
    productId,
    productName,
    type,
    quantity,
    reference,
    date,
    notes,
  };
}

export function aggregateLineItemsByProduct(
  lineItems: { productId: string; quantity: number }[]
): Map<string, number> {
  const map = new Map<string, number>();
  lineItems.forEach((item) => {
    map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
  });
  return map;
}

export interface StockValidationIssue {
  productId: string;
  productName: string;
  requested: number;
  available: number;
}

export function validateAggregatedStock(
  lineItems: InvoiceLineItem[],
  getStock: (productId: string) => number,
  getProductName: (productId: string) => string,
  mode: StockWarningMode
): { ok: boolean; issues: StockValidationIssue[] } {
  const aggregated = aggregateLineItemsByProduct(lineItems);
  const issues: StockValidationIssue[] = [];
  aggregated.forEach((requested, productId) => {
    const available = getStock(productId);
    if (available < requested) {
      issues.push({ productId, productName: getProductName(productId), requested, available });
    }
  });
  if (issues.length === 0) return { ok: true, issues: [] };
  if (mode === "allow") return { ok: true, issues };
  if (mode === "warn") return { ok: true, issues };
  return { ok: false, issues };
}

export function getInventoryValuation(
  products: { id: string; name: string; stockQty: number; salePrice: number }[]
): { total: number; items: { name: string; qty: number; value: number }[] } {
  const items = products.map((p) => ({
    name: p.name,
    qty: p.stockQty,
    value: p.stockQty * p.salePrice,
  }));
  return { total: items.reduce((s, i) => s + i.value, 0), items };
}
