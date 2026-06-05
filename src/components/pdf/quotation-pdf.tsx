"use client";

import { Document, Page, Text, View, Image, StyleSheet, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import type { CompanySettings, Dealer, Quotation } from "@/types";
import { amountInWords } from "@/lib/services/gstCalculator";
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
  col1: { width: "5%" },
  col2: { width: "30%" },
  col3: { width: "10%" },
  col4: { width: "8%" },
  col5: { width: "8%" },
  col6: { width: "8%" },
  col7: { width: "8%" },
  col8: { width: "8%" },
  col9: { width: "8%" },
  col10: { width: "7%" },
  totals: { marginTop: 12, alignItems: "flex-end" },
  totalRow: { flexDirection: "row", width: 200, justifyContent: "space-between", marginBottom: 3 },
  grandTotal: { flexDirection: "row", width: 200, justifyContent: "space-between", marginTop: 6, paddingTop: 6, borderTop: `2px solid ${PDF_BRAND_COLOR}`, fontFamily: "Helvetica-Bold", fontSize: 11 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, borderTop: "1px solid #e2e8e4", paddingTop: 10 },
  bankDetails: { marginTop: 20, padding: 10, backgroundColor: "#f8faf8" },
  signature: { marginTop: 30, textAlign: "right" },
});

interface QuotationPDFProps {
  quotation: Quotation;
  dealer: Dealer;
  company: CompanySettings;
  copyType: "recipient" | "supplier";
}

function QuotationPDFDocument({ quotation, dealer, company, copyType }: QuotationPDFProps) {
  const isSameState = company.state.toLowerCase() === dealer.state.toLowerCase();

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
            <Text style={styles.title}>QUOTATION</Text>
            <Text style={styles.copyLabel}>
              {copyType === "recipient" ? "Original for Recipient" : "Duplicate for Supplier"}
            </Text>
            <Text style={{ marginTop: 8, textAlign: "right" }}>Quotation No: {quotation.quotationNumber}</Text>
            <Text style={{ textAlign: "right" }}>Date: {quotation.quotationDate}</Text>
            <Text style={{ textAlign: "right" }}>Valid Until: {quotation.validUntil}</Text>
          </View>
        </View>

        <View style={[styles.section, styles.row]}>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Quote For:</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{dealer.name}</Text>
            <Text>{dealer.address}</Text>
            <Text>{dealer.city}, {dealer.state} - {dealer.pincode}</Text>
            <Text>GSTIN: {dealer.gstin}</Text>
          </View>
          <View style={{ width: "48%" }}>
            <Text style={styles.label}>Place of Supply:</Text>
            <Text>{dealer.state}</Text>
            <Text style={{ marginTop: 8 }}>Valid Until: {quotation.validUntil}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.col1}>#</Text>
            <Text style={styles.col2}>Description</Text>
            <Text style={styles.col3}>HSN</Text>
            <Text style={styles.col4}>Qty</Text>
            <Text style={styles.col5}>Rate</Text>
            <Text style={styles.col6}>Taxable</Text>
            {isSameState ? (
              <>
                <Text style={styles.col7}>CGST</Text>
                <Text style={styles.col8}>SGST</Text>
              </>
            ) : (
              <Text style={styles.col7}>IGST</Text>
            )}
            <Text style={styles.col10}>Total</Text>
          </View>
          {quotation.lineItems.map((item, i) => (
            <View key={item.id} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
              <Text style={styles.col1}>{i + 1}</Text>
              <Text style={styles.col2}>{item.productName}</Text>
              <Text style={styles.col3}>{item.hsnCode}</Text>
              <Text style={styles.col4}>{item.quantity} {item.unit}</Text>
              <Text style={styles.col5}>{formatNumber(item.rate)}</Text>
              <Text style={styles.col6}>{formatNumber(item.taxableAmount)}</Text>
              {isSameState ? (
                <>
                  <Text style={styles.col7}>{formatNumber(item.cgst)}</Text>
                  <Text style={styles.col8}>{formatNumber(item.sgst)}</Text>
                </>
              ) : (
                <Text style={styles.col7}>{formatNumber(item.igst)}</Text>
              )}
              <Text style={styles.col10}>{formatNumber(item.total)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalRow}><Text>Subtotal:</Text><Text>₹{formatNumber(quotation.subtotal)}</Text></View>
          {(quotation.discountTotal ?? 0) > 0 && (
            <View style={styles.totalRow}><Text>Discount:</Text><Text>-₹{formatNumber(quotation.discountTotal!)}</Text></View>
          )}
          {(quotation.freightCharges ?? 0) > 0 && (
            <View style={styles.totalRow}><Text>Freight:</Text><Text>₹{formatNumber(quotation.freightCharges!)}</Text></View>
          )}
          {quotation.totalCgst > 0 && <View style={styles.totalRow}><Text>CGST:</Text><Text>₹{formatNumber(quotation.totalCgst)}</Text></View>}
          {quotation.totalSgst > 0 && <View style={styles.totalRow}><Text>SGST:</Text><Text>₹{formatNumber(quotation.totalSgst)}</Text></View>}
          {quotation.totalIgst > 0 && <View style={styles.totalRow}><Text>IGST:</Text><Text>₹{formatNumber(quotation.totalIgst)}</Text></View>}
          <View style={styles.grandTotal}><Text>Grand Total:</Text><Text>₹{formatNumber(quotation.grandTotal)}</Text></View>
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={styles.label}>Amount in Words:</Text>
          <Text>{amountInWords(quotation.grandTotal)}</Text>
        </View>

        {quotation.notes && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.label}>Notes:</Text>
            <Text>{quotation.notes}</Text>
          </View>
        )}

        <View style={styles.bankDetails}>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>Bank Details</Text>
          <Text>{company.bankName} | A/C: {company.bankAccount} | IFSC: {company.bankIfsc}</Text>
        </View>

        <View style={styles.signature}>
          <Text>For {company.name}</Text>
          <Text style={{ marginTop: 30 }}>Authorised Signatory</Text>
        </View>

        <View style={styles.footer}>
          <Text style={{ textAlign: "center", color: "#666", fontSize: 8 }}>
            This is a computer-generated quotation. Powered by Advora Labs.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function downloadQuotationPDF(
  quotation: Quotation,
  dealer: Dealer,
  company: CompanySettings,
  copyType: "recipient" | "supplier" = "recipient"
) {
  const blob = await pdf(
    <QuotationPDFDocument quotation={quotation} dealer={dealer} company={company} copyType={copyType} />
  ).toBlob();
  const suffix = copyType === "recipient" ? "dealer" : "owner";
  saveAs(blob, `${quotation.quotationNumber}_${suffix}.pdf`);
}
