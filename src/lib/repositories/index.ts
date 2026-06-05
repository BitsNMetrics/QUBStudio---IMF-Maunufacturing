import type {
  AppData, CompanySettings, Dealer, Invoice, Payment, Product,
  ProductionBatch, Purchase, Supplier, StockMovement, User, ActivityLog,
  Quotation, DeliveryChallan,
} from "@/types";
import { getItem, setItem, STORAGE_KEYS } from "@/lib/storage";
import { createDemoData, SEED_VERSION } from "@/lib/seed/demoData";
import { generateId } from "@/lib/utils";
import {
  generateInvoiceNumber, resolveInvoiceStatus, isBillableInvoice,
} from "@/lib/services/invoiceService";
import { checkCreditLimit } from "@/lib/services/ledgerService";
import {
  aggregateLineItemsByProduct, createStockMovement,
} from "@/lib/services/stockService";
import { validatePaymentAllocations } from "@/lib/services/paymentAllocationService";
import {
  generatePurchaseNumber, generateQuotationNumber, generateChallanNumber, generateCreditNoteNumber,
} from "@/lib/services/purchaseService";

export type SaveResult<T = void> = { ok: true; data?: T } | { ok: false; error: string };

function migrateData(data: AppData): AppData {
  if (!data.activityLogs) data.activityLogs = [];
  if (!data.company.stockWarningMode) data.company.stockWarningMode = "warn";
  if (!data.company.creditLimitMode) data.company.creditLimitMode = "warn";
  if (!data.company.purchasePrefix) data.company.purchasePrefix = "PO";
  if (!data.company.quotationPrefix) data.company.quotationPrefix = "TA";
  if (!data.company.challanPrefix) data.company.challanPrefix = "TA";
  if (!data.quotations) data.quotations = [];
  if (!data.challans) data.challans = [];
  if (data.lastPurchaseNumber === undefined) data.lastPurchaseNumber = data.purchases?.length ?? 0;
  if (data.lastQuotationNumber === undefined) data.lastQuotationNumber = 0;
  if (data.lastChallanNumber === undefined) data.lastChallanNumber = 0;
  data.users.forEach((u) => { if (u.isActive === undefined) u.isActive = true; });
  data.suppliers.forEach((s) => {
    if (s.isActive === undefined) s.isActive = true;
    if (s.paymentTermsDays === undefined) s.paymentTermsDays = 30;
  });
  return data;
}

function getData(): AppData {
  const data = getItem<AppData>(STORAGE_KEYS.APP_DATA);
  if (!data || data.version !== SEED_VERSION) {
    const seeded = createDemoData();
    setItem(STORAGE_KEYS.APP_DATA, seeded);
    return seeded;
  }
  return migrateData(data);
}

function saveData(data: AppData): void {
  setItem(STORAGE_KEYS.APP_DATA, data);
}

function applyStockChange(
  data: AppData,
  productId: string,
  delta: number,
  type: StockMovement["type"],
  reference: string,
  date: string,
  notes?: string
): boolean {
  const product = data.products.find((p) => p.id === productId);
  if (!product) return false;
  const newQty = product.stockQty + delta;
  if (newQty < 0 && data.company.stockWarningMode === "block") return false;
  product.stockQty = Math.max(0, newQty);
  data.stockMovements.push(createStockMovement(productId, product.name, type, delta, reference, date, notes));
  return true;
}

export function initializeData(): AppData { return getData(); }
export function resetDemoData(): AppData {
  const seeded = createDemoData();
  setItem(STORAGE_KEYS.APP_DATA, seeded);
  return seeded;
}
export function getAppData(): AppData { return getData(); }

export function logActivity(
  entityType: ActivityLog["entityType"],
  entityId: string,
  action: string,
  userId: string,
  userName: string,
  details?: string
): void {
  const data = getData();
  data.activityLogs = data.activityLogs || [];
  data.activityLogs.unshift({
    id: generateId(),
    entityType, entityId, action, userId, userName,
    timestamp: new Date().toISOString(),
    details,
  });
  if (data.activityLogs.length > 500) data.activityLogs = data.activityLogs.slice(0, 500);
  saveData(data);
}

export function getActivityLogs(entityType?: string, entityId?: string): ActivityLog[] {
  const logs = getData().activityLogs || [];
  return logs.filter((l) => {
    if (entityType && l.entityType !== entityType) return false;
    if (entityId && l.entityId !== entityId) return false;
    return true;
  });
}

// Company
export function getCompanySettings(): CompanySettings { return getData().company; }
export function saveCompanySettings(settings: CompanySettings): void {
  const data = getData(); data.company = settings; saveData(data);
}

// Users
export function getUsers(): User[] { return getData().users; }
export function getUserById(id: string): User | undefined { return getData().users.find((u) => u.id === id); }
export function getUserByEmail(email: string): User | undefined {
  return getData().users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}
export function saveUser(user: User): void {
  const data = getData();
  const idx = data.users.findIndex((u) => u.id === user.id);
  if (idx >= 0) data.users[idx] = user; else data.users.push(user);
  saveData(data);
}
export function deleteUser(id: string): void {
  const data = getData(); data.users = data.users.filter((u) => u.id !== id); saveData(data);
}

// Dealers
export function getDealers(): Dealer[] { return getData().dealers; }
export function getDealerById(id: string): Dealer | undefined { return getData().dealers.find((d) => d.id === id); }
export function saveDealer(dealer: Dealer): void {
  const data = getData();
  const idx = data.dealers.findIndex((d) => d.id === dealer.id);
  if (idx >= 0) data.dealers[idx] = dealer; else data.dealers.push(dealer);
  saveData(data);
}
export function deleteDealer(id: string): SaveResult {
  const data = getData();
  if (data.invoices.some((i) => i.dealerId === id && isBillableInvoice(i.status))) {
    return { ok: false, error: "Cannot delete dealer with active invoices. Deactivate the dealer instead." };
  }
  if (data.payments.some((p) => p.dealerId === id)) {
    return { ok: false, error: "Cannot delete dealer with payment records." };
  }
  data.dealers = data.dealers.filter((d) => d.id !== id);
  saveData(data);
  return { ok: true };
}
export function createNewDealer(partial: Omit<Dealer, "id" | "createdAt">): Dealer {
  const dealer: Dealer = { ...partial, id: generateId(), createdAt: new Date().toISOString() };
  saveDealer(dealer); return dealer;
}

// Products
export function getProducts(): Product[] { return getData().products; }
export function getProductById(id: string): Product | undefined { return getData().products.find((p) => p.id === id); }
export function saveProduct(product: Product): void {
  const data = getData();
  const idx = data.products.findIndex((p) => p.id === product.id);
  if (idx >= 0) data.products[idx] = product; else data.products.push(product);
  saveData(data);
}
export function deleteProduct(id: string): SaveResult {
  const data = getData();
  if (data.invoices.some((i) => isBillableInvoice(i.status) && i.lineItems.some((li) => li.productId === id))) {
    return { ok: false, error: "Cannot delete product referenced on invoices." };
  }
  if (data.stockMovements.some((m) => m.productId === id)) {
    return { ok: false, error: "Cannot delete product with stock movement history. Deactivate instead." };
  }
  data.products = data.products.filter((p) => p.id !== id);
  saveData(data);
  return { ok: true };
}
export function createNewProduct(partial: Omit<Product, "id" | "createdAt">): Product {
  const product: Product = { ...partial, id: generateId(), createdAt: new Date().toISOString() };
  saveProduct(product); return product;
}

export function recordStockChange(
  productId: string,
  delta: number,
  type: StockMovement["type"],
  reference: string,
  date: string,
  notes?: string
): boolean {
  const data = getData();
  const ok = applyStockChange(data, productId, delta, type, reference, date, notes);
  if (ok) saveData(data);
  return ok;
}

// Invoices
function refreshInvoiceStatus(invoice: Invoice): Invoice {
  if (invoice.status === "void" || invoice.status === "draft" || invoice.status === "cancelled") return invoice;
  const status = resolveInvoiceStatus(invoice.grandTotal, invoice.amountPaid, invoice.dueDate, invoice.status);
  return status !== invoice.status ? { ...invoice, status } : invoice;
}

export function getInvoices(): Invoice[] { return getData().invoices.map(refreshInvoiceStatus); }
export function getInvoiceById(id: string): Invoice | undefined {
  const inv = getData().invoices.find((i) => i.id === id);
  return inv ? refreshInvoiceStatus(inv) : undefined;
}

export function saveInvoice(invoice: Invoice, deductStock = false): SaveResult<Invoice> {
  const data = getData();
  const existing = data.invoices.find((i) => i.id === invoice.id);
  const refreshed = refreshInvoiceStatus(invoice);
  const isFinalizing = deductStock && refreshed.status !== "draft" && (!existing || existing.status === "draft");
  const isCreditNote = refreshed.documentType === "credit_note";

  if (isFinalizing) {
    const dealer = data.dealers.find((d) => d.id === refreshed.dealerId);
    if (dealer && !isCreditNote) {
      const creditCheck = checkCreditLimit(
        dealer,
        refreshed.grandTotal,
        data.invoices.filter((i) => i.id !== refreshed.id),
        data.payments,
        data.company.creditLimitMode ?? "warn"
      );
      if (!creditCheck.allowed) {
        return { ok: false, error: creditCheck.warning ?? "Credit limit exceeded" };
      }
    }

    const aggregated = aggregateLineItemsByProduct(refreshed.lineItems);
    const stockDelta = isCreditNote ? 1 : -1;
    for (const [productId, totalQty] of aggregated) {
      const product = data.products.find((p) => p.id === productId);
      if (!product) continue;
      const projected = product.stockQty + stockDelta * totalQty;
      if (projected < 0 && data.company.stockWarningMode === "block") {
        return { ok: false, error: `Insufficient stock for ${product.name} (need ${totalQty}, have ${product.stockQty})` };
      }
    }
  }

  const idx = data.invoices.findIndex((i) => i.id === refreshed.id);
  if (idx >= 0) data.invoices[idx] = refreshed; else data.invoices.push(refreshed);

  if (isFinalizing) {
    const aggregated = aggregateLineItemsByProduct(refreshed.lineItems);
    const movementType = isCreditNote ? "in" as const : "sale" as const;
    for (const [productId, totalQty] of aggregated) {
      applyStockChange(
        data,
        productId,
        isCreditNote ? totalQty : -totalQty,
        movementType,
        refreshed.invoiceNumber,
        refreshed.invoiceDate,
        isCreditNote ? "Credit note — stock returned" : undefined
      );
    }
  }

  saveData(data);
  return { ok: true, data: refreshed };
}

export function voidInvoice(id: string, reason: string, userId: string, userName: string): boolean {
  const data = getData();
  const invoice = data.invoices.find((i) => i.id === id);
  if (!invoice || invoice.amountPaid > 0 || invoice.status === "void") return false;

  if (invoice.status !== "draft") {
    const aggregated = aggregateLineItemsByProduct(invoice.lineItems);
    const isCreditNote = invoice.documentType === "credit_note";
    for (const [productId, totalQty] of aggregated) {
      applyStockChange(
        data,
        productId,
        isCreditNote ? -totalQty : totalQty,
        "adjustment",
        `VOID-${invoice.invoiceNumber}`,
        new Date().toISOString().split("T")[0],
        "Invoice voided"
      );
    }
  }

  invoice.status = "void";
  invoice.voidedAt = new Date().toISOString();
  invoice.voidReason = reason;
  invoice.updatedAt = new Date().toISOString();
  saveData(data);
  logActivity("invoice", id, "voided", userId, userName, reason);
  return true;
}

export function duplicateInvoice(sourceId: string, userId: string): Invoice | null {
  const source = getInvoiceById(sourceId);
  if (!source) return null;
  const data = getData();
  const number = generateInvoiceNumber(data.company.invoicePrefix, data.lastInvoiceNumber);
  data.lastInvoiceNumber += 1;
  const now = new Date().toISOString();
  const duplicate: Invoice = {
    ...source,
    id: generateId(),
    invoiceNumber: number,
    status: "draft",
    amountPaid: 0,
    invoiceDate: now.split("T")[0],
    dueDate: source.dueDate,
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
    voidedAt: undefined,
    voidReason: undefined,
    linkedInvoiceId: undefined,
    documentType: "invoice",
    lineItems: source.lineItems.map((li) => ({ ...li, id: generateId() })),
  };
  data.invoices.push(duplicate);
  saveData(data);
  return duplicate;
}

export function deleteInvoice(id: string): SaveResult {
  const data = getData();
  const invoice = data.invoices.find((i) => i.id === id);
  if (!invoice) return { ok: false, error: "Invoice not found" };
  if (invoice.status !== "draft") {
    return { ok: false, error: "Only draft invoices can be deleted" };
  }
  data.invoices = data.invoices.filter((i) => i.id !== id);
  saveData(data);
  return { ok: true };
}

export function getNextInvoiceNumber(): string {
  const data = getData();
  const number = generateInvoiceNumber(data.company.invoicePrefix, data.lastInvoiceNumber);
  data.lastInvoiceNumber += 1;
  saveData(data);
  return number;
}

export function getNextCreditNoteNumber(): string {
  const data = getData();
  const number = generateCreditNoteNumber(data.company.invoicePrefix, data.lastInvoiceNumber);
  data.lastInvoiceNumber += 1;
  saveData(data);
  return number;
}

function recalcInvoicePayments(data: AppData, invoiceId: string): void {
  const invoice = data.invoices.find((i) => i.id === invoiceId);
  if (!invoice || invoice.status === "void" || invoice.status === "draft") return;

  let totalPaid = 0;
  data.payments.forEach((p) => {
    if (p.allocations) {
      p.allocations.forEach((a) => { if (a.invoiceId === invoiceId) totalPaid += a.amount; });
    } else if (p.invoiceId === invoiceId) {
      totalPaid += p.amount;
    }
  });

  invoice.amountPaid = Math.round(totalPaid * 100) / 100;
  invoice.status = resolveInvoiceStatus(invoice.grandTotal, invoice.amountPaid, invoice.dueDate, "sent");
  invoice.updatedAt = new Date().toISOString();
}

function applyPaymentAllocations(data: AppData, payment: Payment): void {
  const affectedIds = new Set<string>();
  if (payment.allocations) {
    payment.allocations.forEach((a) => affectedIds.add(a.invoiceId));
  } else if (payment.invoiceId) {
    affectedIds.add(payment.invoiceId);
  }
  affectedIds.forEach((id) => recalcInvoicePayments(data, id));
}

// Payments
export function getPayments(): Payment[] { return getData().payments; }
export function getPaymentById(id: string): Payment | undefined { return getData().payments.find((p) => p.id === id); }

export function savePayment(payment: Payment): SaveResult {
  const data = getData();
  const existing = data.payments.find((p) => p.id === payment.id);
  const validation = validatePaymentAllocations(
    payment,
    data.invoices,
    data.payments,
    existing?.id
  );
  if (!validation.valid) return { ok: false, error: validation.error ?? "Invalid payment allocations" };

  const idx = data.payments.findIndex((p) => p.id === payment.id);
  if (idx >= 0) data.payments[idx] = payment; else data.payments.push(payment);
  applyPaymentAllocations(data, payment);
  saveData(data);
  return { ok: true };
}

export function deletePayment(id: string): void {
  const data = getData();
  const payment = data.payments.find((p) => p.id === id);
  if (!payment) return;
  const affectedIds = new Set<string>();
  payment.allocations?.forEach((a) => affectedIds.add(a.invoiceId));
  if (payment.invoiceId) affectedIds.add(payment.invoiceId);
  data.payments = data.payments.filter((p) => p.id !== id);
  affectedIds.forEach((invId) => recalcInvoicePayments(data, invId));
  saveData(data);
}

export function getPaymentsForInvoice(invoiceId: string): Payment[] {
  return getPayments().filter((p) =>
    p.invoiceId === invoiceId || p.allocations?.some((a) => a.invoiceId === invoiceId)
  );
}

// Phase 2 — Suppliers
export function getSuppliers(): Supplier[] { return getData().suppliers; }
export function getSupplierById(id: string): Supplier | undefined { return getData().suppliers.find((s) => s.id === id); }
export function saveSupplier(supplier: Supplier): void {
  const data = getData();
  const idx = data.suppliers.findIndex((s) => s.id === supplier.id);
  if (idx >= 0) data.suppliers[idx] = supplier; else data.suppliers.push(supplier);
  saveData(data);
}
export function deleteSupplier(id: string): SaveResult {
  const data = getData();
  if (data.purchases.some((p) => p.supplierId === id)) {
    return { ok: false, error: "Cannot delete supplier with purchase records. Deactivate instead." };
  }
  data.suppliers = data.suppliers.filter((s) => s.id !== id);
  saveData(data);
  return { ok: true };
}
export function createNewSupplier(partial: Omit<Supplier, "id" | "createdAt">): Supplier {
  const supplier: Supplier = { ...partial, id: generateId(), createdAt: new Date().toISOString(), isActive: partial.isActive ?? true };
  saveSupplier(supplier);
  return supplier;
}

// Purchases
export function getPurchases(): Purchase[] { return getData().purchases; }
export function getPurchaseById(id: string): Purchase | undefined { return getData().purchases.find((p) => p.id === id); }

export function getNextPurchaseNumber(): string {
  const data = getData();
  const prefix = data.company.purchasePrefix ?? "PO";
  const number = generatePurchaseNumber(prefix, data.lastPurchaseNumber);
  data.lastPurchaseNumber += 1;
  saveData(data);
  return number;
}

export function savePurchase(purchase: Purchase, receiveStock = true): SaveResult {
  const data = getData();
  const existingIdx = data.purchases.findIndex((p) => p.id === purchase.id);
  if (existingIdx >= 0) {
    data.purchases[existingIdx] = purchase;
    saveData(data);
    return { ok: true };
  }
  data.purchases.push(purchase);
  if (receiveStock && purchase.status === "received") {
    purchase.items.forEach((item) => {
      if (item.productId) {
        applyStockChange(data, item.productId, item.quantity, "in", purchase.purchaseNumber, purchase.purchaseDate);
      }
    });
  }
  saveData(data);
  return { ok: true };
}

export function receivePurchase(id: string): SaveResult {
  const data = getData();
  const purchase = data.purchases.find((p) => p.id === id);
  if (!purchase) return { ok: false, error: "Purchase not found" };
  if (purchase.status === "received") return { ok: false, error: "Purchase already received" };
  purchase.status = "received";
  purchase.items.forEach((item) => {
    if (item.productId) {
      applyStockChange(data, item.productId, item.quantity, "in", purchase.purchaseNumber, purchase.purchaseDate, "GRN received");
    }
  });
  saveData(data);
  return { ok: true };
}

export function voidPurchase(id: string, userId: string, userName: string): SaveResult {
  const data = getData();
  const purchase = data.purchases.find((p) => p.id === id);
  if (!purchase) return { ok: false, error: "Purchase not found" };
  if (purchase.status !== "received") return { ok: false, error: "Only received purchases can be voided" };
  purchase.items.forEach((item) => {
    if (item.productId) {
      applyStockChange(
        data, item.productId, -item.quantity, "adjustment",
        `VOID-${purchase.purchaseNumber}`, new Date().toISOString().split("T")[0], "Purchase voided"
      );
    }
  });
  purchase.status = "ordered";
  saveData(data);
  logActivity("purchase", id, "voided", userId, userName);
  return { ok: true };
}

// Production
export function getProductionBatches(): ProductionBatch[] { return getData().productionBatches; }
export function getProductionBatchById(id: string): ProductionBatch | undefined {
  return getData().productionBatches.find((b) => b.id === id);
}

export function saveProductionBatch(batch: ProductionBatch): SaveResult {
  const data = getData();
  const existingIdx = data.productionBatches.findIndex((b) => b.id === batch.id);
  if (existingIdx >= 0) {
    data.productionBatches[existingIdx] = batch;
    saveData(data);
    return { ok: true };
  }
  data.productionBatches.push(batch);
  applyStockChange(data, batch.productId, batch.quantity, "production", batch.batchNumber, batch.productionDate);
  saveData(data);
  return { ok: true };
}

export function deleteProductionBatch(id: string, userId: string, userName: string): SaveResult {
  const data = getData();
  const batch = data.productionBatches.find((b) => b.id === id);
  if (!batch) return { ok: false, error: "Batch not found" };
  const ok = applyStockChange(
    data, batch.productId, -batch.quantity, "adjustment",
    `DEL-${batch.batchNumber}`, new Date().toISOString().split("T")[0], "Production batch deleted"
  );
  if (!ok) return { ok: false, error: "Cannot reverse stock — insufficient quantity" };
  data.productionBatches = data.productionBatches.filter((b) => b.id !== id);
  saveData(data);
  logActivity("production", id, "deleted", userId, userName);
  return { ok: true };
}

export function getStockMovements(): StockMovement[] { return getData().stockMovements; }

export function adjustStock(
  productId: string,
  quantity: number,
  reason: string,
  userId: string,
  userName: string
): boolean {
  const ok = recordStockChange(productId, quantity, "adjustment", `ADJ-${Date.now()}`, new Date().toISOString().split("T")[0], reason);
  if (ok) logActivity("product", productId, "stock_adjusted", userId, userName, `${quantity > 0 ? "+" : ""}${quantity}: ${reason}`);
  return ok;
}

// Quotations
export function getQuotations(): Quotation[] { return getData().quotations; }
export function getQuotationById(id: string): Quotation | undefined {
  return getData().quotations.find((q) => q.id === id);
}

export function getNextQuotationNumber(): string {
  const data = getData();
  const prefix = data.company.quotationPrefix ?? "TA";
  const number = generateQuotationNumber(prefix, data.lastQuotationNumber);
  data.lastQuotationNumber += 1;
  saveData(data);
  return number;
}

export function saveQuotation(quotation: Quotation): void {
  const data = getData();
  const idx = data.quotations.findIndex((q) => q.id === quotation.id);
  if (idx >= 0) data.quotations[idx] = quotation; else data.quotations.push(quotation);
  saveData(data);
}

export function convertQuotationToInvoice(quotationId: string, userId: string): SaveResult<Invoice> {
  const data = getData();
  const quotation = data.quotations.find((q) => q.id === quotationId);
  if (!quotation) return { ok: false, error: "Quotation not found" };
  if (quotation.status === "converted") return { ok: false, error: "Quotation already converted" };
  const dealer = data.dealers.find((d) => d.id === quotation.dealerId);
  if (!dealer) return { ok: false, error: "Dealer not found" };

  const invoiceNumber = generateInvoiceNumber(data.company.invoicePrefix, data.lastInvoiceNumber);
  data.lastInvoiceNumber += 1;
  const now = new Date().toISOString();
  const invoice: Invoice = {
    id: generateId(),
    invoiceNumber,
    dealerId: quotation.dealerId,
    dealerName: quotation.dealerName,
    dealerState: quotation.dealerState,
    invoiceDate: now.split("T")[0],
    dueDate: quotation.validUntil,
    lineItems: quotation.lineItems.map((li) => ({ ...li, id: generateId() })),
    subtotal: quotation.subtotal,
    freightCharges: quotation.freightCharges,
    discountTotal: quotation.discountTotal,
    totalCgst: quotation.totalCgst,
    totalSgst: quotation.totalSgst,
    totalIgst: quotation.totalIgst,
    grandTotal: quotation.grandTotal,
    amountPaid: 0,
    status: "draft",
    notes: quotation.notes,
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
  };
  data.invoices.push(invoice);
  quotation.status = "converted";
  quotation.convertedInvoiceId = invoice.id;
  quotation.updatedAt = now;
  saveData(data);
  return { ok: true, data: invoice };
}

// Delivery Challans
export function getChallans(): DeliveryChallan[] { return getData().challans; }
export function getChallanById(id: string): DeliveryChallan | undefined {
  return getData().challans.find((c) => c.id === id);
}

export function getNextChallanNumber(): string {
  const data = getData();
  const prefix = data.company.challanPrefix ?? "TA";
  const number = generateChallanNumber(prefix, data.lastChallanNumber);
  data.lastChallanNumber += 1;
  saveData(data);
  return number;
}

export function saveChallan(challan: DeliveryChallan): void {
  const data = getData();
  const idx = data.challans.findIndex((c) => c.id === challan.id);
  if (idx >= 0) data.challans[idx] = challan; else data.challans.push(challan);
  saveData(data);
}

// Credit Notes
export function getCreditNotes(): Invoice[] {
  return getInvoices().filter((i) => i.documentType === "credit_note" && i.status !== "void");
}

export function createCreditNoteFromInvoice(
  sourceInvoiceId: string,
  lineItems: Invoice["lineItems"],
  userId: string,
  reason?: string
): SaveResult<Invoice> {
  const source = getInvoiceById(sourceInvoiceId);
  if (!source) return { ok: false, error: "Source invoice not found" };
  if (!isBillableInvoice(source.status)) return { ok: false, error: "Source invoice is not billable" };

  const data = getData();
  const number = generateCreditNoteNumber(data.company.invoicePrefix, data.lastInvoiceNumber);
  data.lastInvoiceNumber += 1;
  const now = new Date().toISOString();
  const subtotal = lineItems.reduce((s, li) => s + li.taxableAmount, 0);
  const creditNote: Invoice = {
    id: generateId(),
    invoiceNumber: number,
    dealerId: source.dealerId,
    dealerName: source.dealerName,
    dealerState: source.dealerState,
    invoiceDate: now.split("T")[0],
    dueDate: now.split("T")[0],
    lineItems,
    subtotal,
    totalCgst: lineItems.reduce((s, li) => s + li.cgst, 0),
    totalSgst: lineItems.reduce((s, li) => s + li.sgst, 0),
    totalIgst: lineItems.reduce((s, li) => s + li.igst, 0),
    grandTotal: lineItems.reduce((s, li) => s + li.total, 0),
    amountPaid: 0,
    status: "sent",
    notes: reason,
    linkedInvoiceId: sourceInvoiceId,
    documentType: "credit_note",
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
  };

  return saveInvoice(creditNote, true);
}
