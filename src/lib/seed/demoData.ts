import { subDays, subMonths, subHours, format } from "date-fns";
import type { AppData, Dealer, Product, User, Supplier, Purchase, ProductionBatch, StockMovement, ActivityLog, Invoice, Payment } from "@/types";
import { calculateLineItem, calculateInvoiceTotals } from "@/lib/services/gstCalculator";
import { computeDueDate, generateInvoiceNumber, resolveInvoiceStatus } from "@/lib/services/invoiceService";
import { generateId } from "@/lib/utils";

export const SEED_VERSION = 4;

const COMPANY_STATE = "Maharashtra";

const dealerNames = [
  "Shree Agro Traders", "Krishna Seeds & Fertilizers", "Ganesh Krishi Kendra",
  "Mahalaxmi Agro Agency", "Bharat Fertilizer House", "Sai Krupa Agro",
  "Om Agro Solutions", "Jai Kisan Enterprises", "Vasant Agro Mart",
  "Rajeshwar Seeds Depot", "Green Valley Agro", "Farm Fresh Distributors",
  "Agro King Suppliers", "Nature Care Agro", "Harvest Plus Agency",
  "Kisan Mitra Store", "Rural Agro Hub", "Crop Care Center",
  "Seed World Maharashtra", "Ferti Grow Traders", "Agri Gold Enterprises",
  "Pune Agro Distributors", "Nashik Krishi Bhandar", "Aurangabad Agro Mart",
  "Kolhapur Seeds House", "Sangli Agro Traders", "Solapur Fertilizer Depot",
  "Ahmednagar Krishi Kendra", "Satara Agro Solutions", "Ratnagiri Farm Supplies",
  "Dhule Agro Agency", "Jalgaon Seeds Mart", "Amravati Krishi Store",
  "Nagpur Agro Distributors", "Akola Fertilizer House", "Latur Agro Traders",
  "Beed Krishi Kendra", "Osmanabad Agro Mart", "Nanded Seeds Depot",
  "Parbhani Farm Care", "Yavatmal Agro Agency", "Wardha Krishi Bhandar",
];

const cities = [
  { city: "Pune", state: "Maharashtra", pincode: "411001" },
  { city: "Mumbai", state: "Maharashtra", pincode: "400001" },
  { city: "Nashik", state: "Maharashtra", pincode: "422001" },
  { city: "Nagpur", state: "Maharashtra", pincode: "440001" },
  { city: "Aurangabad", state: "Maharashtra", pincode: "431001" },
  { city: "Kolhapur", state: "Maharashtra", pincode: "416001" },
  { city: "Ahmedabad", state: "Gujarat", pincode: "380001" },
  { city: "Surat", state: "Gujarat", pincode: "395001" },
  { city: "Vadodara", state: "Gujarat", pincode: "390001" },
  { city: "Bangalore", state: "Karnataka", pincode: "560001" },
];

const productCatalog: Omit<Product, "id" | "createdAt">[] = [
  { name: "NPK 19:19:19 Fertilizer", hsnCode: "3105", category: "Fertilizers", unit: "Bag", gstRate: 5, mrp: 1450, salePrice: 1320, stockQty: 450, lowStockThreshold: 50, isActive: true },
  { name: "Urea 46% N", hsnCode: "3102", category: "Fertilizers", unit: "Bag", gstRate: 5, mrp: 280, salePrice: 266, stockQty: 800, lowStockThreshold: 100, isActive: true },
  { name: "DAP Fertilizer", hsnCode: "3105", category: "Fertilizers", unit: "Bag", gstRate: 5, mrp: 1350, salePrice: 1280, stockQty: 320, lowStockThreshold: 40, isActive: true },
  { name: "Potash MOP", hsnCode: "3104", category: "Fertilizers", unit: "Bag", gstRate: 5, mrp: 1100, salePrice: 1050, stockQty: 280, lowStockThreshold: 30, isActive: true },
  { name: "Zinc Sulphate 21%", hsnCode: "2833", category: "Micronutrients", unit: "Kg", gstRate: 12, mrp: 180, salePrice: 165, stockQty: 500, lowStockThreshold: 50, isActive: true },
  { name: "Boron 20%", hsnCode: "2833", category: "Micronutrients", unit: "Kg", gstRate: 12, mrp: 220, salePrice: 200, stockQty: 200, lowStockThreshold: 25, isActive: true },
  { name: "Hybrid Tomato Seeds", hsnCode: "1209", category: "Seeds", unit: "Pkt", gstRate: 0, mrp: 850, salePrice: 780, stockQty: 150, lowStockThreshold: 20, isActive: true },
  { name: "Hybrid Chilli Seeds", hsnCode: "1209", category: "Seeds", unit: "Pkt", gstRate: 0, mrp: 1200, salePrice: 1100, stockQty: 120, lowStockThreshold: 15, isActive: true },
  { name: "Cotton Hybrid Seeds", hsnCode: "1209", category: "Seeds", unit: "Pkt", gstRate: 0, mrp: 2400, salePrice: 2200, stockQty: 80, lowStockThreshold: 10, isActive: true },
  { name: "Soybean Seeds", hsnCode: "1201", category: "Seeds", unit: "Kg", gstRate: 0, mrp: 95, salePrice: 88, stockQty: 600, lowStockThreshold: 80, isActive: true },
  { name: "Wheat Seeds HD-2967", hsnCode: "1001", category: "Seeds", unit: "Kg", gstRate: 0, mrp: 42, salePrice: 38, stockQty: 900, lowStockThreshold: 100, isActive: true },
  { name: "Imidacloprid 17.8% SL", hsnCode: "3808", category: "Pesticides", unit: "Ltr", gstRate: 18, mrp: 450, salePrice: 420, stockQty: 180, lowStockThreshold: 20, isActive: true },
  { name: "Glyphosate 41% SL", hsnCode: "3808", category: "Pesticides", unit: "Ltr", gstRate: 18, mrp: 380, salePrice: 350, stockQty: 220, lowStockThreshold: 25, isActive: true },
  { name: "Chlorpyrifos 20% EC", hsnCode: "3808", category: "Pesticides", unit: "Ltr", gstRate: 18, mrp: 520, salePrice: 480, stockQty: 150, lowStockThreshold: 15, isActive: true },
  { name: "Mancozeb 75% WP", hsnCode: "3808", category: "Pesticides", unit: "Kg", gstRate: 18, mrp: 340, salePrice: 310, stockQty: 200, lowStockThreshold: 20, isActive: true },
  { name: "Bio Fungicide", hsnCode: "3808", category: "Bio Products", unit: "Ltr", gstRate: 12, mrp: 680, salePrice: 620, stockQty: 90, lowStockThreshold: 10, isActive: true },
  { name: "Vermicompost", hsnCode: "3101", category: "Organic", unit: "Bag", gstRate: 5, mrp: 180, salePrice: 165, stockQty: 350, lowStockThreshold: 40, isActive: true },
  { name: "Neem Oil Emulsion", hsnCode: "3808", category: "Bio Products", unit: "Ltr", gstRate: 12, mrp: 420, salePrice: 390, stockQty: 110, lowStockThreshold: 12, isActive: true },
  { name: "Humic Acid 98%", hsnCode: "3824", category: "Growth Promoters", unit: "Kg", gstRate: 18, mrp: 950, salePrice: 880, stockQty: 75, lowStockThreshold: 8, isActive: true },
  { name: "Seaweed Extract", hsnCode: "3824", category: "Growth Promoters", unit: "Ltr", gstRate: 18, mrp: 580, salePrice: 540, stockQty: 95, lowStockThreshold: 10, isActive: true },
  { name: "Calcium Nitrate", hsnCode: "3102", category: "Fertilizers", unit: "Bag", gstRate: 5, mrp: 890, salePrice: 840, stockQty: 160, lowStockThreshold: 20, isActive: true },
  { name: "Magnesium Sulphate", hsnCode: "2833", category: "Micronutrients", unit: "Kg", gstRate: 12, mrp: 65, salePrice: 58, stockQty: 400, lowStockThreshold: 50, isActive: true },
  { name: "Trichoderma Bio Agent", hsnCode: "3808", category: "Bio Products", unit: "Kg", gstRate: 12, mrp: 320, salePrice: 295, stockQty: 85, lowStockThreshold: 10, isActive: true },
  { name: "Pheromone Trap", hsnCode: "3808", category: "Pesticides", unit: "Pcs", gstRate: 18, mrp: 45, salePrice: 40, stockQty: 500, lowStockThreshold: 60, isActive: true },
  { name: "Sprayer Pump 16L", hsnCode: "8424", category: "Equipment", unit: "Pcs", gstRate: 18, mrp: 1850, salePrice: 1680, stockQty: 45, lowStockThreshold: 5, isActive: true },
];

function hashPassword(password: string): string {
  return btoa(`tanay_demo_${password}`);
}

function createDealers(): Dealer[] {
  return dealerNames.map((name, i) => {
    const loc = cities[i % cities.length];
    return {
      id: `dealer-${i + 1}`,
      name,
      contactPerson: `Mr. ${["Rajesh", "Suresh", "Mahesh", "Ramesh", "Dinesh"][i % 5]} ${["Patil", "Shinde", "Jadhav", "Kulkarni", "Deshmukh"][i % 5]}`,
      phone: `9${String(800000000 + i * 1234567).slice(0, 9)}`,
      email: `contact@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
      address: `${100 + i} Market Road, ${loc.city}`,
      city: loc.city,
      state: loc.state,
      pincode: loc.pincode,
      gstin: `27AABCT${String(1000 + i).padStart(4, "0")}Z${i % 10}`,
      creditTermsDays: 60,
      openingBalance: i % 7 === 0 ? Math.round(Math.random() * 50000) : 0,
      notes: i % 5 === 0 ? "Preferred dealer - priority delivery" : undefined,
      isActive: true,
      createdAt: subMonths(new Date(), 12 + (i % 6)).toISOString(),
    };
  });
}

function createProducts(): Product[] {
  return productCatalog.map((p, i) => ({
    ...p,
    id: `product-${i + 1}`,
    createdAt: subMonths(new Date(), 8).toISOString(),
  }));
}

function createUsers(): User[] {
  return [
    { id: "user-admin", email: "admin@tanayagro.com", passwordHash: hashPassword("admin123"), name: "Tanay Patil", role: "admin", isActive: true, createdAt: new Date().toISOString() },
    { id: "user-accountant", email: "accounts@tanayagro.com", passwordHash: hashPassword("accounts123"), name: "Priya Deshmukh", role: "accountant", isActive: true, createdAt: new Date().toISOString() },
    { id: "user-sales", email: "sales@tanayagro.com", passwordHash: hashPassword("sales123"), name: "Amit Kulkarni", role: "sales", isActive: true, createdAt: new Date().toISOString() },
    { id: "user-production", email: "production@tanayagro.com", passwordHash: hashPassword("prod123"), name: "Vikram Shinde", role: "production", isActive: true, createdAt: new Date().toISOString() },
  ];
}

function createInvoicesAndPayments(dealers: Dealer[], products: Product[]) {
  const invoices: AppData["invoices"] = [];
  const payments: AppData["payments"] = [];
  let invoiceSeq = 1;

  for (let month = 11; month >= 0; month--) {
    const invoicesThisMonth = 5 + Math.floor(Math.random() * 3);
    for (let j = 0; j < invoicesThisMonth; j++) {
      const dealer = dealers[Math.floor(Math.random() * dealers.length)];
      const invoiceDate = format(subDays(subMonths(new Date(), month), Math.floor(Math.random() * 28)), "yyyy-MM-dd");
      const numItems = 1 + Math.floor(Math.random() * 4);
      const lineItems = [];

      for (let k = 0; k < numItems; k++) {
        const product = products[Math.floor(Math.random() * products.length)];
        const qty = product.unit === "Bag" ? 10 + Math.floor(Math.random() * 90) :
          product.unit === "Kg" ? 50 + Math.floor(Math.random() * 200) :
          product.unit === "Ltr" ? 5 + Math.floor(Math.random() * 45) :
          1 + Math.floor(Math.random() * 20);
        lineItems.push(
          calculateLineItem(
            {
              productId: product.id,
              productName: product.name,
              hsnCode: product.hsnCode,
              unit: product.unit,
              quantity: qty,
              rate: product.salePrice,
              gstRate: product.gstRate,
            },
            COMPANY_STATE,
            dealer.state
          )
        );
      }

      const totals = calculateInvoiceTotals(lineItems);
      const dueDate = computeDueDate(invoiceDate, dealer.creditTermsDays);
      const invoiceNumber = generateInvoiceNumber("TA", invoiceSeq++);

      const rand = Math.random();
      let amountPaid = 0;
      let status: AppData["invoices"][0]["status"] = "sent";

      if (rand < 0.35) {
        amountPaid = totals.grandTotal;
        status = "paid";
      } else if (rand < 0.55) {
        amountPaid = Math.round(totals.grandTotal * (0.3 + Math.random() * 0.5) * 100) / 100;
        status = "partial";
      } else if (new Date(dueDate) < new Date()) {
        status = "overdue";
      }

      status = resolveInvoiceStatus(totals.grandTotal, amountPaid, dueDate, status);

      const invoiceId = generateId();
      const invoice = {
        id: invoiceId,
        invoiceNumber,
        dealerId: dealer.id,
        dealerName: dealer.name,
        dealerState: dealer.state,
        invoiceDate,
        dueDate,
        lineItems,
        ...totals,
        amountPaid,
        status,
        createdBy: "user-sales",
        createdAt: invoiceDate + "T10:00:00.000Z",
        updatedAt: invoiceDate + "T10:00:00.000Z",
      };

      invoices.push(invoice);

      if (amountPaid > 0) {
        payments.push({
          id: generateId(),
          dealerId: dealer.id,
          dealerName: dealer.name,
          invoiceId,
          invoiceNumber,
          amount: amountPaid,
          mode: (["cash", "neft", "cheque", "upi"] as const)[Math.floor(Math.random() * 4)],
          reference: `REF${String(Math.floor(Math.random() * 999999)).padStart(6, "0")}`,
          paymentDate: format(subDays(new Date(invoiceDate), -Math.floor(Math.random() * 45)), "yyyy-MM-dd"),
          createdBy: "user-accountant",
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  return { invoices, payments, lastInvoiceNumber: invoiceSeq };
}

function createPhase2Data() {
  const suppliers: Supplier[] = [
    { id: "sup-1", name: "Gujarat Chemicals Ltd", contactPerson: "Mr. Patel", phone: "9876543210", email: "sales@gujchem.com", address: "GIDC Vapi", city: "Vapi", state: "Gujarat", gstin: "24AABCG1234Z1", createdAt: new Date().toISOString() },
    { id: "sup-2", name: "Maharashtra Seeds Corp", contactPerson: "Mrs. Joshi", phone: "9876543211", email: "info@mahseeds.com", address: "MIDC Ahmednagar", city: "Ahmednagar", state: "Maharashtra", gstin: "27AABCM5678Z2", createdAt: new Date().toISOString() },
    { id: "sup-3", name: "Agro Inputs India", contactPerson: "Mr. Sharma", phone: "9876543212", email: "orders@agroinputs.in", address: "Ring Road", city: "Indore", state: "Madhya Pradesh", gstin: "23AABCA9012Z3", createdAt: new Date().toISOString() },
  ];

  const purchases: Purchase[] = [
    { id: "pur-1", purchaseNumber: "PO/2025-26/0001", supplierId: "sup-1", supplierName: "Gujarat Chemicals Ltd", purchaseDate: format(subDays(new Date(), 15), "yyyy-MM-dd"), items: [{ productId: "product-1", productName: "NPK 19:19:19 Fertilizer", quantity: 500, rate: 1100, total: 550000 }], grandTotal: 550000, status: "received", createdAt: new Date().toISOString() },
    { id: "pur-2", purchaseNumber: "PO/2025-26/0002", supplierId: "sup-2", supplierName: "Maharashtra Seeds Corp", purchaseDate: format(subDays(new Date(), 30), "yyyy-MM-dd"), items: [{ productId: "product-7", productName: "Hybrid Tomato Seeds", quantity: 200, rate: 650, total: 130000 }, { productId: "product-8", productName: "Hybrid Chilli Seeds", quantity: 100, rate: 900, total: 90000 }], grandTotal: 220000, status: "received", createdAt: new Date().toISOString() },
    { id: "pur-3", purchaseNumber: "PO/2025-26/0003", supplierId: "sup-3", supplierName: "Agro Inputs India", purchaseDate: format(subDays(new Date(), 45), "yyyy-MM-dd"), items: [{ productId: "product-12", productName: "Imidacloprid 17.8% SL", quantity: 300, rate: 350, total: 105000 }], grandTotal: 105000, status: "received", createdAt: new Date().toISOString() },
  ];

  const productionBatches: ProductionBatch[] = [
    { id: "batch-1", batchNumber: "BATCH/2025/0042", productId: "product-1", productName: "NPK 19:19:19 Fertilizer", quantity: 200, unit: "Bag", productionDate: format(subDays(new Date(), 7), "yyyy-MM-dd"), notes: "Standard batch", createdAt: new Date().toISOString() },
    { id: "batch-2", batchNumber: "BATCH/2025/0043", productId: "product-17", productName: "Vermicompost", quantity: 150, unit: "Bag", productionDate: format(subDays(new Date(), 3), "yyyy-MM-dd"), createdAt: new Date().toISOString() },
  ];

  const stockMovements: StockMovement[] = [
    { id: "sm-1", productId: "product-1", productName: "NPK 19:19:19 Fertilizer", type: "production", quantity: 200, reference: "BATCH/2025/0042", date: format(subDays(new Date(), 7), "yyyy-MM-dd") },
    { id: "sm-2", productId: "product-12", productName: "Imidacloprid 17.8% SL", type: "in", quantity: 300, reference: "PO/2025-26/0003", date: format(subDays(new Date(), 45), "yyyy-MM-dd") },
    { id: "sm-3", productId: "product-2", productName: "Urea 46% N", type: "sale", quantity: -50, reference: "TA/2025-26/0062", date: format(subDays(new Date(), 2), "yyyy-MM-dd") },
    { id: "sm-4", productId: "product-7", productName: "Hybrid Tomato Seeds", type: "out", quantity: -30, reference: "TA/2025-26/0058", date: format(subDays(new Date(), 5), "yyyy-MM-dd") },
  ];

  return { suppliers, purchases, productionBatches, stockMovements };
}

function createActivityLogs(
  invoices: Invoice[],
  payments: Payment[],
  purchases: Purchase[],
  users: User[]
): ActivityLog[] {
  const admin = users.find((u) => u.role === "admin")!;
  const accountant = users.find((u) => u.role === "accountant")!;
  const sales = users.find((u) => u.role === "sales")!;
  const production = users.find((u) => u.role === "production")!;

  const logs: ActivityLog[] = [];
  let dayOffset = 0;

  const add = (
    entityType: ActivityLog["entityType"],
    entityId: string,
    action: string,
    user: User,
    details: string,
    hoursAgo: number
  ) => {
    logs.push({
      id: generateId(),
      entityType,
      entityId,
      action,
      userId: user.id,
      userName: user.name,
      timestamp: subHours(new Date(), hoursAgo).toISOString(),
      details,
    });
  };

  const finalized = invoices.filter((i) => i.status !== "draft" && i.status !== "void").slice(0, 12);
  finalized.forEach((inv, i) => {
    add("invoice", inv.id, "finalized", sales, `${inv.invoiceNumber} — ₹${inv.grandTotal.toLocaleString("en-IN")}`, 24 * (dayOffset + i) + 2);
  });
  dayOffset += 12;

  payments.slice(0, 10).forEach((p, i) => {
    add(
      "payment",
      p.id,
      "created",
      accountant,
      `${p.dealerName} — ₹${p.amount.toLocaleString("en-IN")} (${p.mode.toUpperCase()})`,
      24 * (dayOffset + i) + 5
    );
  });
  dayOffset += 10;

  purchases.forEach((p, i) => {
    add("purchase", p.id, "received", production, `GRN received — ${p.purchaseNumber}`, 24 * (dayOffset + i) + 8);
  });
  dayOffset += purchases.length;

  const voided = invoices.find((i) => i.status === "void");
  if (voided) {
    add("invoice", voided.id, "voided", admin, "Duplicate entry — voided by admin", 24 * dayOffset);
  } else {
    const sample = finalized[0];
    if (sample) add("invoice", sample.id, "voided", admin, "Customer order cancelled before dispatch", 24 * dayOffset);
  }
  dayOffset += 1;

  add("product", "product-1", "stock_adjusted", production, "+50: Physical count correction", 24 * dayOffset + 3);
  add("product", "product-12", "stock_adjusted", production, "-12: Damaged stock write-off", 24 * dayOffset + 4);
  add("production", "batch-1", "deleted", production, "Batch BATCH/2025/0042 removed after QC failure", 24 * dayOffset + 6);
  add("purchase", "pur-1", "voided", admin, "Supplier invoice mismatch — PO reversed", 24 * dayOffset + 10);
  add("dealer", "dealer-1", "updated", sales, "Credit terms updated to 45 days", 24 * dayOffset + 12);
  add("payment", payments[0]?.id || "pay-demo", "updated", accountant, "Reallocated to correct invoice", 24 * dayOffset + 14);
  add("invoice", finalized[1]?.id || "inv-demo", "created_draft", sales, "Draft saved for review", 24 * dayOffset + 16);
  add("challan", "ch-demo-1", "dispatched", sales, "DC/TA/2025-26/0001 dispatched to Shree Agro Traders", 24 * dayOffset + 18);
  add("quotation", "qt-demo-1", "converted", sales, "QT/TA/2025-26/0001 converted to invoice", 24 * dayOffset + 20);

  return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function createDemoData(): AppData {
  const dealers = createDealers();
  const products = createProducts();
  const users = createUsers();
  const { invoices, payments, lastInvoiceNumber } = createInvoicesAndPayments(dealers, products);
  const phase2 = createPhase2Data();
  const activityLogs = createActivityLogs(invoices, payments, phase2.purchases, users);

  return {
    version: SEED_VERSION,
    users,
    company: {
      id: "company-1",
      name: "Tanay Agro Industries Pvt. Ltd.",
      tagline: "Quality Agronics Solutions Since 1998",
      address: "Plot No. 42, MIDC Industrial Area",
      city: "Pune",
      state: COMPANY_STATE,
      pincode: "411057",
      phone: "+91 98765 43210",
      email: "info@tanayagro.com",
      gstin: "27AABCT1234Z1",
      pan: "AABCT1234Z",
      invoicePrefix: "TA",
      invoiceStartNumber: 1,
      defaultCreditDays: 60,
      bankName: "State Bank of India",
      bankAccount: "12345678901",
      bankIfsc: "SBIN0001234",
      stockWarningMode: "warn",
      creditLimitMode: "warn",
      purchasePrefix: "PO",
      quotationPrefix: "TA",
      challanPrefix: "TA",
    },
    activityLogs: activityLogs,
    dealers,
    products,
    invoices,
    payments,
    quotations: [],
    challans: [],
    lastInvoiceNumber,
    lastPurchaseNumber: phase2.purchases.length,
    lastQuotationNumber: 0,
    lastChallanNumber: 0,
    ...phase2,
  };
}

export const DEMO_CREDENTIALS = [
  { role: "Admin", email: "admin@tanayagro.com", password: "admin123" },
  { role: "Accountant", email: "accounts@tanayagro.com", password: "accounts123" },
  { role: "Sales", email: "sales@tanayagro.com", password: "sales123" },
  { role: "Production", email: "production@tanayagro.com", password: "prod123" },
];
