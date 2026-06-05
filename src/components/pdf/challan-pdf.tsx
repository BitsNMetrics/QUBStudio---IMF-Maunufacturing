"use client";

import { Document, Page, Text, View, Image, StyleSheet, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import type { CompanySettings, Dealer, DeliveryChallan } from "@/types";
import { formatNumber } from "@/lib/utils";
import { PDF_BRAND_COLOR } from "@/lib/theme";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  logo: { width: 56, height: 56, marginBottom: 6, objectFit: "contain" },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", textAlign: "right" },
  copyLabel: { fontSize: 8, color: "#666", textAlign: "right", marginTop: 2 },
  section: { marginBottom: 12 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  label: { color: "#666", marginBottom: 2 },
  table: { marginTop: 12 },
  tableHeader: { flexDirection: "row", backgroundColor: PDF_BRAND_COLOR, color: "#fff", padding: 6, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 5 },
  tableRowAlt: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 5, backgroundColor: "#f8faf8" },
  col1: { width: "6%" },
  col2: { width: "44%" },
  col3: { width: "14%" },
  col4: { width: "18%" },
  col5: { width: "18%" },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, borderTop: "1px solid #e2e8e4", paddingTop: 10 },
  signature: { marginTop: 30, flexDirection: "row", justifyContent: "space-between" },
  disclaimer: { marginTop: 16, padding: 8, backgroundColor: "#f8faf8", fontSize: 8, color: "#666" },
});

interface ChallanPDFProps {
  challan: DeliveryChallan;
  dealer: Dealer;
  company: CompanySettings;
}

function ChallanPDFDocument({ challan, dealer, company }: ChallanPDFProps) {
  const totalQty = challan.lineItems.reduce((s, li) => s + li.quantity, 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {company.logoBase64 ? (
              <Image src={company.logoBase64} style={styles.logo} />
            ) : null}
            <Text style={styles.companyName}>{company.name}</Text>
            <Text>{company.tagline}</Text>
            <Text style={{ marginTop: 4 }}>{company.address}</Text>
            <Text>{company.city}, {company.state} - {company.pincode}</Text>
            <Text>GSTIN: {company.gstin}</Text>
            <Text>Phone: {company.phone}</Text>
          </View>
          <View>
            <Text style={styles.title}>DELIVERY CHALLAN</Text>
            <Text style={styles.copyLabel}>Not a Tax Invoice</Text>
            <Text style={{ marginTop: 8, textAlign: "right" }}>Challan No: {challan.challanNumber}</Text>
            <Text style={{ textAlign: "right" }}>Date: {challan.challanDate}</Text>
            <Text style={{ textAlign: "right" }}>Status: {challan.status.toUpperCase()}</Text>
            {challan.linkedInvoiceNumber && (
              <Text style={{ textAlign: "right" }}>Ref Invoice: {challan.linkedInvoiceNumber}</Text>
            )}
          </View>
        </View>

        <View style={[styles.section, styles.row]}>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Deliver To:</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{dealer.name}</Text>
            <Text>{dealer.address}</Text>
            <Text>{dealer.city}, {dealer.state} - {dealer.pincode}</Text>
            <Text>GSTIN: {dealer.gstin}</Text>
          </View>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Dispatch From:</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{company.name}</Text>
            <Text>{company.address}</Text>
            <Text>{company.city}, {company.state} - {company.pincode}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.col1}>#</Text>
            <Text style={styles.col2}>Description</Text>
            <Text style={styles.col3}>HSN</Text>
            <Text style={styles.col4}>Qty</Text>
            <Text style={styles.col5}>Unit</Text>
          </View>
          {challan.lineItems.map((item, i) => (
            <View key={item.id} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
              <Text style={styles.col1}>{i + 1}</Text>
              <Text style={styles.col2}>{item.productName}</Text>
              <Text style={styles.col3}>{item.hsnCode}</Text>
              <Text style={styles.col4}>{formatNumber(item.quantity)}</Text>
              <Text style={styles.col5}>{item.unit}</Text>
            </View>
          ))}
        </View>

        <View style={{ marginTop: 10, textAlign: "right" }}>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>Total Items: {challan.lineItems.length} · Total Qty: {formatNumber(totalQty)}</Text>
        </View>

        {challan.notes && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.label}>Notes:</Text>
            <Text>{challan.notes}</Text>
          </View>
        )}

        <View style={styles.disclaimer}>
          <Text>
            This delivery challan is issued for transportation of goods only and does not constitute a tax invoice.
            No GST or ledger entries are created from this document.
          </Text>
        </View>

        <View style={styles.signature}>
          <View>
            <Text>Receiver&apos;s Signature</Text>
            <Text style={{ marginTop: 40, borderTop: "1px solid #ccc", width: 160 }}> </Text>
            <Text style={{ marginTop: 4, fontSize: 8, color: "#666" }}>Name & Date</Text>
          </View>
          <View>
            <Text>For {company.name}</Text>
            <Text style={{ marginTop: 40 }}>Authorised Signatory</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={{ textAlign: "center", color: "#666", fontSize: 8 }}>
            Computer-generated delivery challan. Powered by Advora Labs.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function downloadChallanPDF(
  challan: DeliveryChallan,
  dealer: Dealer,
  company: CompanySettings
) {
  const blob = await pdf(
    <ChallanPDFDocument challan={challan} dealer={dealer} company={company} />
  ).toBlob();
  saveAs(blob, `${challan.challanNumber}_challan.pdf`);
}
