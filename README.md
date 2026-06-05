# Tanay Agro — Business Management System (IMS)

Advanced GST-compliant inventory & billing platform for agronics manufacturing. Built by **Advora Labs**.

## Features

### Sales & Billing
- **Dashboard** — KPIs, aging summary, collection efficiency, date range filters, role-based layouts
- **Dealers** — Multi-page CRUD, compare up to 4 dealers, ledger, credit limits with enforce/warn modes
- **Products** — Catalog with detail pages, stock tracking, Excel export
- **Invoices** — 3-step wizard, discounts, freight, stock warnings (block/warn/allow), edit drafts, void/duplicate, branded PDF
- **Quotations** — Proforma quotes with PDF, convert to invoice
- **Delivery Challans** — Dispatch documents linked to invoices (no ledger impact)
- **Credit Notes** — Sales returns linked to source invoice, stock reversal
- **Payments** — FIFO auto-allocation, manual split, edit/reallocate, receipt PDF

### Procurement & Inventory
- **Suppliers** — Supplier detail with purchase history and AP outstanding
- **Purchases** — PO workflow (ordered → received via GRN), void with stock reversal
- **Production** — Batch management with delete/reversal
- **Inventory** — Stock levels, movements, valuation UI, reconciliation report, manual adjustments

### Reports & Compliance
- Sales, collections, aging, dealer statements (**PDF**), dealer comparison, product analytics
- GSTR-1 lite export (B2B + HSN summary), purchase register export

### Platform
- **Audit Log** — Global activity trail for admins
- **Notifications** — Header bell with overdue invoices and low-stock alerts
- **Global Search** — ⌘K command palette (dealers, products, invoices)
- **Settings** — Logo upload, stock/credit limit modes, user management, demo reset

Full operational guide available in-app (help button, bottom-right) and as PDF download from Settings → Documentation.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tanayagro.com | admin123 |
| Accountant | accounts@tanayagro.com | accounts123 |
| Sales | sales@tanayagro.com | sales123 |
| Production | production@tanayagro.com | prod123 |

## 15-Minute Stakeholder Demo

1. Login as Admin → dashboard (This Quarter filter)
2. Create quotation → send → convert to invoice
3. Finalize invoice with stock check → verify inventory movement
4. Record payment with FIFO allocation → edit payment reallocation
5. Reports → Dealer statement → download **PDF**
6. Reports → GST & Purchases → export GSTR-1 lite
7. Purchases → create PO → Receive GRN on detail page
8. Inventory → Valuation tab → export
9. Credit note from invoice → verify outstanding decreases
10. Audit log → review activity trail

## Tech Stack

Next.js 15 · TypeScript · Tailwind v4 · shadcn/ui · Recharts · @react-pdf/renderer · localStorage (demo)

## Host & Share Demo Link

**Recommended:** [Vercel](https://vercel.com) (free, native Next.js, HTTPS).

The app needs **no backend** — hosting only serves the frontend. Each visitor's demo data stays in their browser (localStorage), same as local dev.

```powershell
cd "c:\Users\Jay Gajanan\Desktop\Advora Labs"
npx vercel login
npx vercel --prod
```

Full steps (GitHub integration, client handoff, troubleshooting): see **[DEPLOY.md](./DEPLOY.md)**.

After deploy, share: `https://your-project.vercel.app/login`

---

© 2025 Advora Labs · Confidential client demo for Tanay Agro
