export interface GuideStep {
  title: string;
  description: string;
}

export interface GuideSection {
  id: string;
  title: string;
  summary?: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: GuideStep[];
  children?: { title: string; bullets: string[] }[];
}

export const DEMO_CREDENTIALS = [
  { role: "Admin", email: "admin@tanayagro.com", password: "admin123" },
  { role: "Accountant", email: "accounts@tanayagro.com", password: "accounts123" },
  { role: "Sales", email: "sales@tanayagro.com", password: "sales123" },
  { role: "Production", email: "production@tanayagro.com", password: "prod123" },
];

export const ROLE_MATRIX = [
  {
    role: "Admin",
    access: "Full access — all modules, settings, user management, audit log, demo reset",
  },
  {
    role: "Accountant",
    access: "Invoices (create/edit), payments, financial reports, view dealers/products/inventory/purchases/quotations/challans — no settings or user management",
  },
  {
    role: "Sales",
    access: "Dealers (view), invoices (create), quotations & challans (full), basic reports (sales, comparison, product analytics) — no payments, purchases, production, or financial reports",
  },
  {
    role: "Production",
    access: "Products (view), inventory (view + adjustments), production batches, purchases (view only) — no sales, invoices, or payments",
  },
];

export const USER_GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "overview",
    title: "What Is This System?",
    summary: "Tanay Agro IMS is a complete business management demo for an agronics distributor — built by Advora Labs.",
    paragraphs: [
      "Tanay Agro Industries sells agricultural inputs (fertilizers, seeds, pesticides, micronutrients, bio products, etc.) to dealers across India. This app helps them run day-to-day operations: selling to dealers on credit, collecting payments, tracking stock, buying from suppliers, and filing GST summaries.",
      "Think of it as one place for sales, finance, warehouse, and management — instead of Excel sheets, WhatsApp messages, and paper invoices.",
      "This is a client demo. All data lives in your browser (localStorage). There is no cloud server, no real email/WhatsApp, and no sync between two computers.",
    ],
    bullets: [
      "Dashboard — KPIs, charts, overdue alerts, quick actions",
      "Sales — Dealers, Products, Invoices, Quotations, Delivery Challans, Credit Notes",
      "Finance — Payments, Reports, Dealer Statements (PDF), GST exports",
      "Operations — Purchases, Suppliers, Production, Inventory",
      "Admin — Settings, Users, Audit Log, Demo Reset",
    ],
  },
  {
    id: "business-basics",
    title: "Business Basics (For New Users)",
    summary: "If you do not know agronics or Indian GST billing, start here.",
    children: [
      {
        title: "What is Agronics?",
        bullets: [
          "Agronics = agriculture + organics — products used by farmers and dealers: fertilizers, seeds, pesticides, growth promoters, bio/organic inputs, equipment",
          "Tanay Agro is a manufacturer/distributor — they sell to dealers (not directly to every farmer in this demo)",
          "Dealers buy on credit (pay later), usually with 30–60 day payment terms",
        ],
      },
      {
        title: "Key people & records",
        bullets: [
          "Dealer — your customer (shop/distributor who buys from Tanay Agro). Has GSTIN, credit limit, and payment terms",
          "Supplier — who Tanay Agro buys raw materials or goods from (purchase orders)",
          "Product — item in catalog with HSN code, GST rate, sale price, and stock quantity",
          "Invoice — tax bill to dealer; reduces stock when finalized",
          "Payment — money received from dealer; applied to open invoices",
        ],
      },
      {
        title: "Indian GST (simplified)",
        bullets: [
          "GSTIN — 15-character tax ID for registered businesses",
          "HSN — product classification code used on invoices for GST returns",
          "CGST + SGST — when Tanay Agro and dealer are in the same state (split tax)",
          "IGST — when dealer is in a different state (integrated tax)",
          "GSTR-1 — monthly outward supply return; this demo exports a lite B2B summary, not government filing format",
        ],
      },
      {
        title: "Money flow (simple)",
        bullets: [
          "1. Create quotation (optional price quote) → convert to invoice when dealer confirms",
          "2. Finalize invoice → dealer owes money + stock goes down",
          "3. Dispatch goods → delivery challan (proof of dispatch, no billing impact)",
          "4. Dealer pays → record payment → applied to invoices (FIFO or manual)",
          "5. Returns → credit note → reduces what dealer owes + stock comes back",
        ],
      },
    ],
  },
  {
    id: "glossary",
    title: "Glossary of Terms",
    bullets: [
      "Outstanding — money dealer still owes on unpaid/partial invoices",
      "Credit limit — maximum ₹ a dealer can owe at once; system can block/warn on new invoices",
      "Credit terms — days until payment is due (e.g. 60 days from invoice date)",
      "Due date — invoice date + credit terms; after this, invoice may show as Overdue",
      "Draft — saved but not official; no stock impact, can still edit",
      "Finalize — makes invoice official; deducts stock and appears in reports/ledger",
      "Void — cancels invoice; restores stock only if no payments were recorded",
      "FIFO — First In First Out; payments auto-applied to oldest due invoices first",
      "GRN — Goods Receipt Note; confirms purchase order received and adds stock",
      "PO — Purchase Order to supplier; stock added only after GRN, not when PO is created",
      "Billable invoice — any invoice that is not draft, void, or cancelled (counts in sales/outstanding)",
      "Ledger — running account of debits (invoices) and credits (payments + credit notes)",
      "Low stock — product quantity at or below its low-stock threshold",
      "FY — Financial Year in India: April to March (e.g. 2025-26)",
    ],
  },
  {
    id: "getting-started",
    title: "Getting Started",
    steps: [
      { title: "Open the app", description: "Run npm run dev and open http://localhost:3000 (or your deployed URL)" },
      { title: "Log in", description: "Use demo credentials below. Admin is best for full client demos. Sales/Accountant/Production show role-restricted menus." },
      { title: "Reset demo data", description: "Before each presentation: Settings → Demo Reset → Restore Demo Data. Gives consistent dealers, invoices, and numbers." },
      { title: "Find help anytime", description: "Help button (bottom-right) opens this guide. Settings → Documentation has the full guide. Download PDF for offline handoff." },
      { title: "Quick search", description: "Press Ctrl+K (Windows) or ⌘K (Mac) to jump to dealers, products, or invoices." },
    ],
    bullets: DEMO_CREDENTIALS.map((c) => `${c.role}: ${c.email} / ${c.password}`),
  },
  {
    id: "roles-permissions",
    title: "Roles & Permissions",
    summary: "Each login sees only the menu items their role allows. Switch roles on the login page to demo restrictions.",
    paragraphs: [
      "Permissions are enforced on every page — if you try to open a URL without access, you are redirected to the dashboard.",
    ],
    children: [
      {
        title: "Admin",
        bullets: [
          "Sees every sidebar item including Audit Log and Settings",
          "Can manage users, company settings, demo reset, stock/credit modes",
          "Can void invoices, delete production batches, manage inventory adjustments",
          "Can compare dealers side-by-side (Dealers → Compare)",
        ],
      },
      {
        title: "Accountant",
        bullets: [
          "Focus: billing, collections, and financial reporting",
          "Can create and edit invoices, record and edit payments",
          "Can view dealers, products, inventory, purchases, quotations, challans (read-only where noted)",
          "Can access financial report tabs: Collections, Aging, Dealer Statement, GST exports",
          "Cannot access Settings, Users, Audit Log, or Production management",
        ],
      },
      {
        title: "Sales",
        bullets: [
          "Focus: dealer relationships, quoting, invoicing, dispatch docs",
          "Can view dealers and products; create invoices and quotations; manage challans",
          "Can view basic reports: Sales, Dealer Comparison, Product Analytics",
          "Cannot record payments, view outstanding aging, GST reports, purchases, production, or settings",
        ],
      },
      {
        title: "Production",
        bullets: [
          "Focus: warehouse, manufacturing, stock control",
          "Can view products, manage production batches, view/adjust inventory, view purchase orders",
          "Cannot create invoices, record payments, or access sales/finance modules",
          "Ideal demo: show GRN + production batch + stock adjustment workflow",
        ],
      },
    ],
  },
  {
    id: "navigation",
    title: "Navigation & Shortcuts",
    bullets: [
      "Sidebar — hover to expand on desktop; shows only modules your role can access",
      "Breadcrumbs — top of page shows where you are (e.g. Dashboard → Invoices → TA/2025-26/0042)",
      "Header bell — overdue invoices and low-stock alerts with quick links",
      "Global search — Ctrl+K / ⌘K: search dealers (name, city), products (name, category), invoices (number, dealer)",
      "Help FAB — floating button bottom-right opens this guide in a side panel on any dashboard page",
      "Date range picker — on Dashboard and Reports; default is often This Quarter or YTD",
    ],
  },
  {
    id: "modules",
    title: "Module Guide (Detailed)",
    children: [
      {
        title: "Dashboard",
        bullets: [
          "Purpose: morning overview — how much sold, collected, outstanding, and what needs attention",
          "KPI cards: Sales, Outstanding, Collection Efficiency, Active Dealers, Overdue count, Low Stock count",
          "Financial KPIs (Outstanding, Collection Efficiency) hidden for Sales role by default",
          "Charts: Aging summary, Sales trend, Payment collections, Invoice status pie, Top dealers",
          "Lists: Recent invoices (last 8), Overdue alerts strip",
          "Date filter: Today, This Week, This Month, This Quarter (default), Last 30 Days, YTD, Custom",
          "Widget toggles: show/hide individual KPIs and charts (saved in browser)",
          "Quick actions: New Invoice, Record Payment, Add Dealer, Reports, Low Stock, Overdue — each checks your permission",
        ],
      },
      {
        title: "Dealers",
        bullets: [
          "Purpose: master list of customers who buy from Tanay Agro",
          "Create dealer: name, contact, phone, email, address, city, state, pincode, GSTIN (required), credit terms (days), credit limit (₹), opening balance, notes, tags",
          "List filters: search, state, active/inactive, outstanding range (Zero / ₹1–50K / ₹50K–1L / Above ₹1L)",
          "Export: Excel download of filtered dealer list",
          "Detail → Overview: outstanding balance, credit utilization %, total sales, contact info",
          "Detail → Invoices: all non-draft invoices for this dealer",
          "Detail → Payments: every payment received from this dealer",
          "Detail → Ledger: opening balance + invoices (debit) + credit notes & payments (credit) with running balance",
          "Compare (Admin): pick up to 4 dealers — outstanding, invoice count, sales, credit terms side-by-side",
          "Delete rule: cannot delete if active invoices or payments exist — deactivate instead",
          "Outstanding = opening balance + invoiced (net of credit notes) − payments received",
        ],
      },
      {
        title: "Products",
        bullets: [
          "Purpose: catalog of everything Tanay Agro sells or tracks in stock",
          "Fields: name, HSN code, category, unit (kg/litre/bag etc.), GST rate (0/5/12/18/28%), MRP, sale price, stock qty, low-stock threshold, active flag",
          "Categories: Fertilizers, Seeds, Pesticides, Micronutrients, Bio Products, Organic, Growth Promoters, Equipment",
          "Stock status pills: In Stock, Low Stock (at/below threshold), Out of Stock (zero)",
          "List filters: category, GST rate, stock status, active/inactive; export catalog to Excel",
          "Detail → Stock History: every movement (in, out, sale, production, adjustment) with date and reference",
          "Detail → Invoice Sales: which invoices sold this product and revenue",
          "Detail → Details: HSN, unit, category, GST rate, created date",
          "Delete rule: blocked if used on billable invoices or has stock movement history",
        ],
      },
      {
        title: "Invoices",
        bullets: [
          "Purpose: official GST tax invoice to dealer — creates receivable and reduces stock",
          "Wizard Step 1 — Select Dealer: pick dealer, invoice date; preview CGST/SGST vs IGST based on states",
          "Wizard Step 2 — Line Items: add products, quantity, rate, discount %; live stock badges show availability",
          "Wizard Step 3 — Review: freight charges, notes; Save Draft or Finalize Invoice",
          "Invoice number format: {prefix}/{FY}/{sequence} e.g. TA/2025-26/0001",
          "Due date: invoice date + dealer credit terms days",
          "Statuses: Draft (editable, no stock) → Unpaid/Sent (finalized) → Partial → Paid; Overdue if past due with balance; Void (cancelled)",
          "Finalize: deducts stock (sale movement); checks stock mode (block/warn/allow) and credit limit mode",
          "Void: only if no payments recorded; restores stock via adjustment movement",
          "Duplicate: creates new draft copy with new invoice number",
          "Detail actions: Download PDF, Print, Edit (draft only), Record Payment, Void",
          "Detail tabs: Details, Line Items, Payment History, Activity",
          "PDF: branded GST invoice with company logo, dealer GSTIN, line-wise tax breakup",
        ],
      },
      {
        title: "Quotations",
        bullets: [
          "Purpose: price quote before dealer confirms — no stock or ledger impact until converted",
          "Number format: QT/{prefix}/{FY}/{sequence}",
          "Statuses: Draft → Sent → Accepted → Converted (or Expired)",
          "Mark Sent: from draft — indicates quote shared with dealer",
          "Mark Accepted: from sent — dealer agreed to terms",
          "Convert to Invoice: creates a draft invoice with same lines; quotation marked Converted",
          "Valid until date: used as due date on converted invoice",
          "PDF export available from quotation detail",
          "Sales role can create and manage quotations; Accountant can view only",
        ],
      },
      {
        title: "Delivery Challans",
        bullets: [
          "Purpose: dispatch document when goods leave warehouse — proof of delivery, not a tax bill",
          "Number format: DC/{prefix}/{FY}/{sequence}",
          "Statuses: Draft → Dispatched → Delivered",
          "Create wizard: Step 1 dealer (+ optional link to invoice auto-fills lines), Step 2 line items (product + qty), Step 3 review",
          "Important: challans do NOT change stock or dealer outstanding — billing happens on invoice",
          "Optional link to invoice: ties dispatch to a specific bill",
          "Mark Dispatched / Mark Delivered on detail page updates status",
          "PDF export for printing and driver copy",
        ],
      },
      {
        title: "Credit Notes",
        bullets: [
          "Purpose: when dealer returns goods or gets a billing correction — reduces what they owe",
          "Number prefix: CN/ — stored as documentType credit_note",
          "Wizard Step 1: pick source invoice (must be billable, not already a credit note)",
          "Wizard Step 2: select lines to return; can return partial quantity (≤ original qty)",
          "Wizard Step 3: enter reason/notes; finalize immediately (not saved as draft)",
          "On finalize: stock restored (in movement), dealer outstanding reduced, linked to source invoice",
          "Void credit note: reverses the stock restoration (same rules as invoice void)",
          "Credit notes cannot receive payment allocations — they reduce balance directly",
        ],
      },
      {
        title: "Payments",
        bullets: [
          "Purpose: record money received from dealer and apply to open invoices",
          "Fields: dealer, amount, payment date, mode (Cash / Cheque / NEFT / UPI), reference number, notes",
          "Allocation — Auto FIFO (default): oldest due-date invoices paid first automatically",
          "Allocation — Manual: tick invoices and enter amount per invoice; total must equal payment amount",
          "Validation: amount > 0; cannot exceed dealer total outstanding; each line ≤ that invoice's outstanding",
          "After save: invoice statuses update (Partial/Paid); amountPaid field updated on each invoice",
          "Edit payment: Payment detail → Edit — change allocations or delete payment (recalculates invoices)",
          "Receipt PDF: download from payment detail page",
          "Pre-fill: open Record Payment from invoice detail, or use ?invoice={id} in URL",
          "List KPIs: total outstanding (all dealers), this month collected",
          "Filters: dealer, date range, payment mode",
        ],
      },
      {
        title: "Reports",
        bullets: [
          "Purpose: analysis, compliance exports, and dealer statements",
          "Global date filter applies to most tabs (default often YTD)",
          "Sales tab (all roles with reports.view): total sales, invoice count, avg value, trend chart, invoice table, Excel export",
          "Collections tab (financial): total collected, collection rate, pie by payment mode, Excel export",
          "Aging tab (financial): buckets Current, 1–30, 31–60, 61–90, 90+ days; by dealer and by invoice",
          "Dealer Statement tab (financial): pick dealer + period; ledger table; Excel + PDF statement download",
          "Dealer Comparison tab: up to 4 dealers — sales, collections, outstanding, invoice count",
          "Product Analytics tab: revenue by category, top 20 products by revenue/qty",
          "GST & Purchases tab (financial): Export GSTR-1 B2B, HSN Summary, Purchase Register",
          "Sales role cannot see Collections, Aging, Dealer Statement, or GST tabs",
        ],
      },
      {
        title: "Purchases",
        bullets: [
          "Purpose: buy stock/raw materials from suppliers",
          "Create PO: select supplier, date, line items (product, qty, rate), notes",
          "Number format: {purchasePrefix}/{FY}/{sequence} e.g. PO/2025-26/0001",
          "Status ordered: PO created — stock NOT added yet",
          "Receive GRN (on detail page): marks received, adds stock (in movement) for each line",
          "Void PO: only if already received — reverses stock and returns status to ordered",
          "List filters and search by supplier, status, date",
        ],
      },
      {
        title: "Suppliers",
        bullets: [
          "Purpose: master list of vendors Tanay Agro buys from",
          "Fields: name, contact, phone, email, address, city, state, pincode, GSTIN, payment terms (days), active flag",
          "Detail page: purchase history and accounts-payable style outstanding",
          "Create/edit in dialog from list page",
          "Delete blocked if purchase records exist — deactivate instead",
        ],
      },
      {
        title: "Production",
        bullets: [
          "Purpose: record finished goods manufactured in-house (adds stock)",
          "Fields: batch number (auto), product, quantity, unit, production date, optional cost, notes",
          "New batch: immediately adds stock via production movement",
          "Delete batch: reverses stock (adjustment); blocked if insufficient stock to reverse",
          "Number format: BATCH/{year}/{sequence}",
          "Production role can create/delete batches; others view-only or no access",
        ],
      },
      {
        title: "Inventory",
        bullets: [
          "Stock Levels tab: all products with qty, threshold, status pill; banner shows low/out-of-stock counts",
          "Movements tab: full ledger of every stock change — date, product, type, qty (+/−), reference doc, notes",
          "Movement types: in (purchase/return), out, production, sale (invoice), adjustment (void/manual)",
          "Valuation tab: total inventory value at sale price; per-product breakdown; Excel export",
          "Reconciliation tab: flags products where recorded qty ≠ sum of movements (data integrity check)",
          "Stock Adjustment (Inventory → Adjustments or link): add or remove qty with mandatory reason",
          "Adjustments require inventory.manage permission; logged in audit log as stock_adjusted",
          "Stock block mode (Settings): prevents finalize if insufficient stock",
        ],
      },
      {
        title: "Audit Log",
        bullets: [
          "Purpose: who did what and when — Admin only in sidebar",
          "Shows last 500 events, newest first",
          "KPIs: total events, this week, today",
          "Search: user name, entity type, action, entity ID, details text",
          "Entity types: invoice, payment, dealer, product, purchase, production, quotation, challan",
          "Sample actions: created_draft, finalized, voided, credit_note_created, received (GRN), dispatched, delivered, converted, stock_adjusted",
          "Demo seed includes sample entries — reset demo if log appears empty (SEED_VERSION 4+)",
        ],
      },
    ],
  },
  {
    id: "workflows",
    title: "Step-by-Step Workflows",
    children: [
      {
        title: "Sell to a dealer (full cycle)",
        bullets: [
          "1. Ensure dealer exists (Dealers → Add) with GSTIN and credit terms",
          "2. Optional: Quotations → create quote → Mark Sent → Mark Accepted → Convert to Invoice",
          "3. Or: Invoices → New → pick dealer → add line items → Finalize",
          "4. Optional: Challans → create dispatch doc when goods ship",
          "5. When dealer pays: Payments → Record Payment → FIFO or manual allocate",
          "6. Check Reports → Dealer Statement for period-end reconciliation PDF",
        ],
      },
      {
        title: "Handle a return",
        bullets: [
          "1. Credit Notes → New → select original invoice",
          "2. Tick lines and enter return quantities",
          "3. Finalize — stock comes back, dealer outstanding drops",
          "4. Verify on dealer Ledger tab that credit appears",
        ],
      },
      {
        title: "Restock from supplier",
        bullets: [
          "1. Suppliers → add supplier if new",
          "2. Purchases → New PO → add products and quantities → save (status: ordered)",
          "3. When goods arrive: open PO detail → Receive GRN → stock increases",
          "4. Check Inventory → Movements to confirm in entries",
        ],
      },
      {
        title: "Manufacture finished goods",
        bullets: [
          "1. Production → New Batch → select output product and quantity",
          "2. Save — stock increases immediately",
          "3. View batch on Production list; delete only if you need to reverse (requires sufficient stock logic)",
        ],
      },
      {
        title: "Fix stock mismatch",
        bullets: [
          "1. Inventory → Reconciliation tab — find products with variance",
          "2. Inventory → Adjustments → select product, +/- qty, enter reason",
          "3. Audit log records stock_adjusted with your user name",
        ],
      },
      {
        title: "Month-end GST prep (demo)",
        bullets: [
          "1. Reports → set date range to the month",
          "2. GST & Purchases tab → Export GSTR-1 B2B (outward invoices)",
          "3. Export HSN Summary (product-wise tax summary)",
          "4. Export Purchase Register (inward purchases)",
          "Note: these are lite Excel summaries for demo — not government JSON format",
        ],
      },
    ],
  },
  {
    id: "settings-guide",
    title: "Settings (Every Tab Explained)",
    summary: "Settings → only Admin can change most values. All roles with settings.view can open the page.",
    children: [
      {
        title: "Company tab",
        bullets: [
          "Company logo — PNG/JPG max 500 KB; appears on invoice PDFs; stored as base64 in browser",
          "Name, tagline, full address, city, state, pincode — printed on invoices and statements",
          "Phone, email — contact on documents",
          "GSTIN, PAN — tax identity; GSTIN + state drive CGST/SGST vs IGST on every invoice",
          "Bank name, account number, IFSC — shown on invoice for payment instructions",
        ],
      },
      {
        title: "Invoice tab",
        bullets: [
          "Invoice prefix — e.g. TA/2025-26; combined with FY and sequence for invoice numbers",
          "Start number — next invoice uses this sequence (demo default continues from seed)",
          "Default credit days — applied to new dealers and influences payment due dates",
        ],
      },
      {
        title: "Tax tab",
        bullets: [
          "Read-only view of GSTIN, PAN, and company state",
          "Edit GSTIN/state in Company tab — changes affect all new invoices immediately",
          "Same state as dealer → CGST + SGST split; different state → IGST",
        ],
      },
      {
        title: "Stock tab",
        bullets: [
          "Stock Warning Mode — Block: cannot finalize invoice if qty > available stock; Warn: allows with warning; Allow: no stock check",
          "Credit Limit Mode — Block: cannot finalize if dealer outstanding + new invoice > credit limit; Warn: allows with warning; Allow: no check",
          "Recommended for demos: Block stock + Warn credit limit (shows controls without blocking every sale)",
        ],
      },
      {
        title: "Users tab (Admin only)",
        bullets: [
          "Create user: name, email, password (min 6 chars), role (admin/accountant/sales/production)",
          "Change role via dropdown — cannot change your own role while logged in",
          "Deactivate user — blocks login; cannot deactivate yourself",
          "Signup page creates Sales role users only",
        ],
      },
      {
        title: "Notifications tab",
        bullets: [
          "WhatsApp and Email cards are placeholders marked Phase 3",
          "Not functional in this demo — no messages are sent",
          "Future: payment reminders, overdue alerts, invoice PDF email",
        ],
      },
      {
        title: "Documentation tab",
        bullets: [
          "Full operational guide embedded on this page",
          "Download User Guide PDF for client handoff or printing",
          "Same content as Help button (bottom-right) and /dashboard/guide page",
        ],
      },
      {
        title: "Demo Reset tab (Admin only)",
        bullets: [
          "Restores entire demo dataset: ~40 dealers, ~25 products, 60+ invoices, suppliers, purchases, users, audit samples",
          "Permanently replaces ALL current browser data — cannot undo",
          "Use before every client presentation for consistent numbers",
          "Page reloads automatically after reset",
        ],
      },
    ],
  },
  {
    id: "demo-script",
    title: "15-Minute Demo Script",
    steps: [
      { title: "Login as Admin (2 min)", description: "Dashboard → This Quarter KPIs → point out Overdue and Low Stock → quick action strip" },
      { title: "Sales flow (4 min)", description: "Quotations → create → Mark Sent → Convert OR Invoices → 3-step wizard → finalize with stock check" },
      { title: "Collections (3 min)", description: "Payments → Record with FIFO → show invoice status change → Edit payment to reallocate" },
      { title: "Reports (2 min)", description: "Dealer Statement → PDF download → GST tab → export GSTR-1 lite" },
      { title: "Operations (2 min)", description: "Purchases → PO → Receive GRN → Inventory valuation tab" },
      { title: "Wrap-up (2 min)", description: "Audit Log → Settings → log out → login as Sales → show restricted sidebar" },
    ],
  },
  {
    id: "operations",
    title: "Operations & Business Rules",
    bullets: [
      "Reset demo before every presentation: Settings → Demo Reset",
      "Billable invoice = not draft, void, or cancelled — used in sales, outstanding, and aging",
      "Ledger debit = invoices; credit = credit notes + payments",
      "Aging excludes paid invoices and credit notes",
      "Void invoice: blocked if any payment recorded; void restores stock",
      "Void credit note: reverses stock that was restored",
      "Delete guards: dealers/products/suppliers with linked records cannot be deleted — set inactive instead",
      "Payment validation: allocation total must equal payment amount (±₹0.01); no over-allocation per invoice",
      "PO workflow: ordered (no stock) → received via GRN (stock in) → void reverses stock",
      "Challans never affect stock or ledger — invoices and credit notes do",
      "Quotation convert creates draft invoice only — stock deducts on finalize",
      "Global search: Ctrl+K / ⌘K — max 5 results per category",
      "Session expires after 24 hours — log in again",
    ],
  },
  {
    id: "limitations",
    title: "Demo Limitations",
    bullets: [
      "Data stored in browser localStorage only — clearing site data or another browser = empty app",
      "No multi-user sync — two people on two laptops see different data",
      "Passwords are demo-only (not production security)",
      "No real email, WhatsApp, or SMS — notification settings are placeholders",
      "GSTR exports are lite Excel summaries, not government filing JSON",
      "No e-way bill, dealer portal, mobile field app, or bank reconciliation",
      "Indian FY numbering hardcoded in some places (e.g. production batch year in UI)",
      "Credit notes and invoices share invoice view route — filter by document type on list",
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    bullets: [
      "Blank or wrong numbers → Settings → Demo Reset → wait for reload",
      "Cannot finalize invoice → check stock (Block mode) or credit limit (Block mode) on Settings → Stock tab",
      "Payment save fails → ensure allocation total equals payment amount; each allocation ≤ invoice outstanding",
      "Audit log empty → run Demo Reset (seed version 4+ includes sample audit entries)",
      "Sidebar item missing → your role may not have permission; try Admin login",
      "Compare dealers missing → requires Admin (dealers.manage permission)",
      "Inventory adjustment missing → requires inventory.manage (Admin or Production)",
      "Build locally → npm install && npm run build; npm start for production serve",
      "Technical handoff → see project README; built by Advora Labs",
    ],
  },
];

export const GUIDE_VERSION = "2.0";
export const GUIDE_PRODUCT_NAME = "Tanay Agro IMS";
