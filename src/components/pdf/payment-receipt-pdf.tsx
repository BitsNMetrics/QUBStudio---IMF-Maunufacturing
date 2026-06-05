"use client";

import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { format, parseISO } from "date-fns";
import type { CompanySettings, Dealer, Payment } from "@/types";
import { amountInWords } from "@/lib/services/gstCalculator";
import { formatNumber } from "@/lib/utils";
import { PDF_BRAND_COLOR } from "@/lib/theme";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", textAlign: "right" },
  section: { marginBottom: 12 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  label: { color: "#666", marginBottom: 2 },
  table: { marginTop: 12 },
  tableHeader: { flexDirection: "row", backgroundColor: PDF_BRAND_COLOR, color: "#fff", padding: 6, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 5 },
  tableRowAlt: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 5, backgroundColor: "#f8faf8" },
  colInvoice: { width: "50%" },
  colAmount: { width: "50%", textAlign: "right" },
  amountBox: { marginTop: 16, padding: 12, backgroundColor: "#f8faf8", borderRadius: 4 },
  amountWords: { marginTop: 8, fontStyle: "italic", color: "#444" },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, borderTop: "1px solid #e2e8e4", paddingTop: 10 },
  signature: { marginTop: 30, textAlign: "right" },
});

interface PaymentReceiptPDFProps {
  payment: Payment;
  dealer: Dealer;
  company: CompanySettings;
}

function PaymentReceiptDocument({ payment, dealer, company }: PaymentReceiptPDFProps) {
  const allocations = payment.allocations?.length
    ? payment.allocations
    : payment.invoiceId
      ? [{ invoiceId: payment.invoiceId, invoiceNumber: payment.invoiceNumber || "—", amount: payment.amount }]
      : [];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.companyName}>{company.name}</Text>
            <Text>{company.tagline}</Text>
            <Text style={{ marginTop: 4 }}>{company.address}</Text>
            <Text>{company.city}, {company.state} - {company.pincode}</Text>
            <Text>GSTIN: {company.gstin}</Text>
            <Text>Phone: {company.phone}</Text>
          </View>
          <View>
            <Text style={styles.title}>PAYMENT RECEIPT</Text>
            <Text style={{ marginTop: 8, textAlign: "right" }}>Receipt No: {payment.id.slice(-8).toUpperCase()}</Text>
            <Text style={{ textAlign: "right" }}>Date: {format(parseISO(payment.paymentDate), "dd MMM yyyy")}</Text>
            <Text style={{ textAlign: "right" }}>Mode: {payment.mode.toUpperCase()}</Text>
            {payment.reference && <Text style={{ textAlign: "right" }}>Ref: {payment.reference}</Text>}
          </View>
        </View>

        <View style={[styles.section, styles.row]}>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Received From:</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{dealer.name}</Text>
            <Text>{dealer.address}</Text>
            <Text>{dealer.city}, {dealer.state} - {dealer.pincode}</Text>
            <Text>GSTIN: {dealer.gstin}</Text>
            <Text>Phone: {dealer.phone}</Text>
          </View>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Payment Details:</Text>
            <Text>Amount: ₹{formatNumber(payment.amount)}</Text>
            <Text>Payment Date: {format(parseISO(payment.paymentDate), "dd MMM yyyy")}</Text>
            <Text>Payment Mode: {payment.mode.toUpperCase()}</Text>
            {payment.reference && <Text>Reference: {payment.reference}</Text>}
          </View>
        </View>

        {allocations.length > 0 && (
          <View style={styles.table}>
            <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 6 }}>Allocation Breakdown</Text>
            <View style={styles.tableHeader}>
              <Text style={styles.colInvoice}>Invoice #</Text>
              <Text style={styles.colAmount}>Amount (₹)</Text>
            </View>
            {allocations.map((a, i) => (
              <View key={a.invoiceId} style={i % 2 === 1 ? styles.tableRowAlt : styles.tableRow}>
                <Text style={styles.colInvoice}>{a.invoiceNumber}</Text>
                <Text style={styles.colAmount}>{formatNumber(a.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.amountBox}>
          <View style={styles.row}>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>Total Amount Received</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>₹{formatNumber(payment.amount)}</Text>
          </View>
          <Text style={styles.amountWords}>{amountInWords(payment.amount)}</Text>
        </View>

        {payment.notes && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.label}>Notes:</Text>
            <Text>{payment.notes}</Text>
          </View>
        )}

        <View style={styles.signature}>
          <Text>For {company.name}</Text>
          <Text style={{ marginTop: 40 }}>Authorised Signatory</Text>
        </View>

        <View style={styles.footer}>
          <Text style={{ textAlign: "center", color: "#666", fontSize: 8 }}>
            This is a computer-generated receipt. Powered by Advora Labs.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function downloadPaymentReceiptPDF(
  payment: Payment,
  dealer: Dealer,
  company: CompanySettings
) {
  const blob = await pdf(
    <PaymentReceiptDocument payment={payment} dealer={dealer} company={company} />
  ).toBlob();
  const dateStr = format(parseISO(payment.paymentDate), "yyyy-MM-dd");
  saveAs(blob, `receipt_${dealer.name.replace(/\s+/g, "_")}_${dateStr}.pdf`);
}
