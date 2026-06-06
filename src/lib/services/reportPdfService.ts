import { format, parseISO } from "date-fns";
import { saveAs } from "file-saver";
import type { CompanySettings, Dealer, LedgerEntry } from "@/types";
import { formatCurrency } from "@/lib/utils";

export { downloadStatementPDF } from "@/components/pdf/statement-pdf";

export function exportStatementToText(
  company: Pick<CompanySettings, "name" | "email">,
  dealer: Dealer,
  ledger: LedgerEntry[],
  closingBalance: number,
  periodLabel: string
): string {
  const lines: string[] = [
    `${company.name.toUpperCase()} — DEALER STATEMENT`,
    "=".repeat(50),
    "",
    `Dealer: ${dealer.name}`,
    `Contact: ${dealer.contactPerson}`,
    `Address: ${dealer.address}, ${dealer.city}, ${dealer.state} - ${dealer.pincode}`,
    `GSTIN: ${dealer.gstin}`,
    `Period: ${periodLabel}`,
    `Generated: ${format(new Date(), "dd MMM yyyy HH:mm")}`,
    "",
    "-".repeat(50),
    "Date       | Reference    | Description              | Debit        | Credit       | Balance",
    "-".repeat(50),
  ];

  ledger.forEach((e) => {
    const date = format(parseISO(e.date), "dd/MM/yy").padEnd(10);
    const ref = e.reference.slice(0, 12).padEnd(12);
    const desc = e.description.slice(0, 24).padEnd(24);
    const debit = e.debit ? formatCurrency(e.debit).padStart(12) : "".padStart(12);
    const credit = e.credit ? formatCurrency(e.credit).padStart(12) : "".padStart(12);
    const balance = formatCurrency(e.balance).padStart(12);
    lines.push(`${date} | ${ref} | ${desc} | ${debit} | ${credit} | ${balance}`);
  });

  lines.push("-".repeat(50));
  lines.push(`Closing Balance: ${formatCurrency(closingBalance)}`);
  lines.push("");
  lines.push(`This is a computer-generated statement. For queries, contact ${company.email || "accounts"}.`);

  return lines.join("\n");
}

export function downloadStatementText(
  company: Pick<CompanySettings, "name" | "email">,
  dealer: Dealer,
  ledger: LedgerEntry[],
  closingBalance: number,
  periodLabel: string
): void {
  const content = exportStatementToText(company, dealer, ledger, closingBalance, periodLabel);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const filename = `statement_${dealer.name.replace(/\s+/g, "_")}_${periodLabel.replace(/\s+/g, "_")}.txt`;
  saveAs(blob, filename);
}
