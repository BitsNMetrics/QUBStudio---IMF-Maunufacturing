export type UserRole = "admin" | "accountant" | "sales" | "production";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Session {
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  expiresAt: string;
}

export type StockWarningMode = "block" | "warn" | "allow";
export type CreditLimitMode = "block" | "warn" | "allow";

export interface CompanySettings {
  id: string;
  name: string;
  tagline: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  gstin: string;
  pan: string;
  logoBase64?: string;
  invoicePrefix: string;
  invoiceStartNumber: number;
  defaultCreditDays: number;
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  stockWarningMode: StockWarningMode;
  creditLimitMode?: CreditLimitMode;
  purchasePrefix?: string;
  quotationPrefix?: string;
  challanPrefix?: string;
}

export interface Dealer {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  creditTermsDays: number;
  creditLimit?: number;
  openingBalance: number;
  notes?: string;
  tags?: string[];
  isActive: boolean;
  createdAt: string;
}

export type GstRate = 0 | 5 | 12 | 18 | 28;

export interface Product {
  id: string;
  name: string;
  hsnCode: string;
  category: string;
  unit: string;
  gstRate: GstRate;
  mrp: number;
  salePrice: number;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  createdAt: string;
}

export type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "overdue" | "void" | "cancelled";
export type DocumentType = "invoice" | "credit_note";

export interface InvoiceLineItem {
  id: string;
  productId: string;
  productName: string;
  hsnCode: string;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent?: number;
  gstRate: GstRate;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  dealerId: string;
  dealerName: string;
  dealerState: string;
  invoiceDate: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  freightCharges?: number;
  discountTotal?: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  grandTotal: number;
  amountPaid: number;
  status: InvoiceStatus;
  notes?: string;
  linkedInvoiceId?: string;
  documentType?: DocumentType;
  voidedAt?: string;
  voidReason?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMode = "cash" | "cheque" | "neft" | "upi";

export interface PaymentAllocation {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
}

export interface Payment {
  id: string;
  dealerId: string;
  dealerName: string;
  invoiceId?: string;
  invoiceNumber?: string;
  allocations?: PaymentAllocation[];
  amount: number;
  mode: PaymentMode;
  reference?: string;
  paymentDate: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: "invoice" | "payment" | "opening";
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode?: string;
  gstin: string;
  paymentTermsDays?: number;
  isActive?: boolean;
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  rate: number;
  total: number;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  items: PurchaseItem[];
  grandTotal: number;
  notes?: string;
  status: "ordered" | "received";
  createdAt: string;
}

export interface ProductionBatch {
  id: string;
  batchNumber: string;
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  productionDate: string;
  productionCost?: number;
  notes?: string;
  createdAt: string;
}

export type StockMovementType = "in" | "out" | "production" | "sale" | "adjustment";

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantity: number;
  reference: string;
  date: string;
  notes?: string;
}

export type QuotationStatus = "draft" | "sent" | "accepted" | "converted" | "expired";

export interface Quotation {
  id: string;
  quotationNumber: string;
  dealerId: string;
  dealerName: string;
  dealerState: string;
  quotationDate: string;
  validUntil: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  freightCharges?: number;
  discountTotal?: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  grandTotal: number;
  status: QuotationStatus;
  notes?: string;
  convertedInvoiceId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ChallanStatus = "draft" | "dispatched" | "delivered";

export interface DeliveryChallan {
  id: string;
  challanNumber: string;
  dealerId: string;
  dealerName: string;
  dealerState: string;
  challanDate: string;
  linkedInvoiceId?: string;
  linkedInvoiceNumber?: string;
  lineItems: InvoiceLineItem[];
  status: ChallanStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  entityType: "invoice" | "payment" | "dealer" | "product" | "purchase" | "production" | "quotation" | "challan";
  entityId: string;
  action: string;
  userId: string;
  userName: string;
  timestamp: string;
  details?: string;
}

export interface AppData {
  version: number;
  users: User[];
  company: CompanySettings;
  dealers: Dealer[];
  products: Product[];
  invoices: Invoice[];
  payments: Payment[];
  suppliers: Supplier[];
  purchases: Purchase[];
  productionBatches: ProductionBatch[];
  stockMovements: StockMovement[];
  activityLogs: ActivityLog[];
  quotations: Quotation[];
  challans: DeliveryChallan[];
  lastInvoiceNumber: number;
  lastPurchaseNumber: number;
  lastQuotationNumber: number;
  lastChallanNumber: number;
}
