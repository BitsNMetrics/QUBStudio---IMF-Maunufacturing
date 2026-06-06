"use client";

import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { format } from "date-fns";
import {
  USER_GUIDE_SECTIONS,
  DEMO_CREDENTIALS,
  ROLE_MATRIX,
  GUIDE_VERSION,
  GUIDE_PRODUCT_NAME,
} from "@/lib/content/userGuide";
import { PDF_BRAND_COLOR } from "@/lib/theme";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: "Helvetica", lineHeight: 1.4 },
  coverTitle: { fontSize: 22, fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR, marginBottom: 8 },
  coverSub: { fontSize: 11, color: "#444", marginBottom: 4 },
  coverMeta: { fontSize: 8, color: "#666", marginTop: 24 },
  sectionTitle: { fontSize: 13, fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR, marginBottom: 8, marginTop: 4 },
  subTitle: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 4 },
  paragraph: { marginBottom: 6, color: "#333" },
  bullet: { marginBottom: 3, paddingLeft: 8, color: "#333" },
  stepNum: { fontFamily: "Helvetica-Bold", color: PDF_BRAND_COLOR },
  tableHeader: { flexDirection: "row", backgroundColor: PDF_BRAND_COLOR, padding: 4 },
  tableHeaderCell: { flex: 1, color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 8 },
  tableRow: { flexDirection: "row", borderBottom: "1px solid #e2e8e4", padding: 4 },
  tableCell: { flex: 1, fontSize: 8 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, fontSize: 7, color: "#999", textAlign: "center" },
});

function GuidePDFDocument() {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.coverTitle}>{GUIDE_PRODUCT_NAME}</Text>
        <Text style={styles.coverSub}>Operational & Demo User Guide</Text>
        <Text style={styles.coverSub}>Prepared by Advora Labs</Text>
        <Text style={styles.coverMeta}>Version {GUIDE_VERSION} · Generated {format(new Date(), "dd MMM yyyy")}</Text>
        <Text style={{ ...styles.coverMeta, marginTop: 40 }}>Demo build — localStorage only · Not for production use</Text>

        <Text style={{ ...styles.sectionTitle, marginTop: 48 }}>Table of Contents</Text>
        {USER_GUIDE_SECTIONS.map((s, i) => (
          <Text key={s.id} style={styles.bullet}>{i + 1}. {s.title}</Text>
        ))}

        <Text style={styles.footer}>{GUIDE_PRODUCT_NAME} User Guide · Advora Labs · Confidential demo handoff document</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionTitle}>Demo Credentials</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.tableHeaderCell}>Role</Text>
          <Text style={styles.tableHeaderCell}>Email</Text>
          <Text style={styles.tableHeaderCell}>Password</Text>
        </View>
        {DEMO_CREDENTIALS.map((c) => (
          <View key={c.email} style={styles.tableRow}>
            <Text style={styles.tableCell}>{c.role}</Text>
            <Text style={styles.tableCell}>{c.email}</Text>
            <Text style={styles.tableCell}>{c.password}</Text>
          </View>
        ))}

        <Text style={{ ...styles.sectionTitle, marginTop: 16 }}>Role Access Matrix</Text>
        {ROLE_MATRIX.map((r) => (
          <View key={r.role} style={{ marginBottom: 6 }}>
            <Text style={styles.subTitle}>{r.role}</Text>
            <Text style={styles.paragraph}>{r.access}</Text>
          </View>
        ))}
        <Text style={styles.footer}>{GUIDE_PRODUCT_NAME} User Guide · Page 2</Text>
      </Page>

      {USER_GUIDE_SECTIONS.map((section) => (
        <Page key={section.id} size="A4" style={styles.page}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {section.summary && <Text style={styles.paragraph}>{section.summary}</Text>}
          {section.paragraphs?.map((p) => (
            <Text key={p.slice(0, 30)} style={styles.paragraph}>{p}</Text>
          ))}
          {section.bullets?.map((b) => (
            <Text key={b.slice(0, 40)} style={styles.bullet}>• {b}</Text>
          ))}
          {section.steps?.map((step, i) => (
            <View key={step.title} style={{ marginBottom: 6 }}>
              <Text style={styles.paragraph}>
                <Text style={styles.stepNum}>{i + 1}. </Text>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{step.title}</Text>
                {" — "}{step.description}
              </Text>
            </View>
          ))}
          {section.children?.map((child) => (
            <View key={child.title} wrap={false}>
              <Text style={styles.subTitle}>{child.title}</Text>
              {child.bullets.map((b) => (
                <Text key={b.slice(0, 35)} style={styles.bullet}>• {b}</Text>
              ))}
            </View>
          ))}
          <Text style={styles.footer}>{GUIDE_PRODUCT_NAME} User Guide · {section.title}</Text>
        </Page>
      ))}
    </Document>
  );
}

export async function downloadUserGuidePDF(): Promise<void> {
  const blob = await pdf(<GuidePDFDocument />).toBlob();
  saveAs(blob, `BMS_User_Guide_${format(new Date(), "yyyy-MM-dd")}.pdf`);
}
