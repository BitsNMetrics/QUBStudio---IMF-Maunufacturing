"use client";

import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { format, parseISO } from "date-fns";
import type { CompanySettings, Dealer, LedgerEntry } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { PDF_BRAND_COLOR } from "@/lib/theme";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: "Helvetica" },
  header: { marginBottom: 20 },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR, marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#666" },
  tableHeader: { flexDirection: "row", backgroundColor: PDF_BRAND_COLOR, color: "#fff", padding: 6, fontFamily: "Helvetica-Bold", marginTop: 16 },
  tableRow: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 5 },
  colDate: { width: "12%" },
  colRef: { width: "16%" },
  colDesc: { width: "32%" },
  colNum: { width: "13%", textAlign: "right" },
  closing: { marginTop: 16, paddingTop: 8, borderTop: `2px solid ${PDF_BRAND_COLOR}`, alignItems: "flex-end" },
});

interface StatementPDFProps {
  companyName: string;
  companyEmail: string;
  dealer: Dealer;
  ledger: LedgerEntry[];
  closingBalance: number;
  periodLabel: string;
}

function StatementPDFDocument({ companyName, companyEmail, dealer, ledger, closingBalance, periodLabel }: StatementPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>DEALER STATEMENT</Text>
          <Text style={styles.subtitle}>{companyName}</Text>
          <Text style={{ marginTop: 8 }}>{dealer.name}</Text>
          <Text>{dealer.address}, {dealer.city}, {dealer.state} - {dealer.pincode}</Text>
          <Text>GSTIN: {dealer.gstin}</Text>
          <Text style={{ marginTop: 6 }}>Period: {periodLabel}</Text>
          <Text>Generated: {format(new Date(), "dd MMM yyyy HH:mm")}</Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colDate}>Date</Text>
          <Text style={styles.colRef}>Reference</Text>
          <Text style={styles.colDesc}>Description</Text>
          <Text style={styles.colNum}>Debit</Text>
          <Text style={styles.colNum}>Credit</Text>
          <Text style={styles.colNum}>Balance</Text>
        </View>

        {ledger.map((e) => (
          <View key={e.id} style={styles.tableRow}>
            <Text style={styles.colDate}>{format(parseISO(e.date), "dd/MM/yy")}</Text>
            <Text style={styles.colRef}>{e.reference}</Text>
            <Text style={styles.colDesc}>{e.description}</Text>
            <Text style={styles.colNum}>{e.debit ? formatCurrency(e.debit) : ""}</Text>
            <Text style={styles.colNum}>{e.credit ? formatCurrency(e.credit) : ""}</Text>
            <Text style={styles.colNum}>{formatCurrency(e.balance)}</Text>
          </View>
        ))}

        <View style={styles.closing}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>
            Closing Balance: {formatCurrency(closingBalance)}
          </Text>
        </View>

        <Text style={{ marginTop: 24, fontSize: 8, color: "#666" }}>
          This is a computer-generated statement. For queries, contact {companyEmail || "accounts"}.
        </Text>
      </Page>
    </Document>
  );
}

export async function downloadStatementPDF(
  company: Pick<CompanySettings, "name" | "email">,
  dealer: Dealer,
  ledger: LedgerEntry[],
  closingBalance: number,
  periodLabel: string
): Promise<void> {
  const blob = await pdf(
    <StatementPDFDocument
      companyName={company.name}
      companyEmail={company.email}
      dealer={dealer}
      ledger={ledger}
      closingBalance={closingBalance}
      periodLabel={periodLabel}
    />
  ).toBlob();
  saveAs(blob, `statement_${dealer.name.replace(/\s+/g, "_")}_${periodLabel.replace(/\s+/g, "_")}.pdf`);
}
