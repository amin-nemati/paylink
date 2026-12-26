import { join } from "node:path";
import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

const arabic = join(process.cwd(), "node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff");
const latin = join(process.cwd(), "node_modules/@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff");
Font.register({ family: "Vazirmatn Arabic", src: arabic });
Font.register({ family: "Vazirmatn Latin", src: latin });

const styles = StyleSheet.create({
  page: { paddingTop: 94, paddingBottom: 36, paddingHorizontal: 32, color: "#172438", fontSize: 10 },
  text: { fontFamily: ["Vazirmatn Arabic", "Vazirmatn Latin"], direction: "rtl", textAlign: "right" },
  header: { position: "absolute", top: 28, left: 32, right: 32 },
  title: { fontSize: 17, marginBottom: 9 },
  row: { flexDirection: "row-reverse", borderBottomWidth: 0.6, borderBottomColor: "#E3E7EB" },
  columnHeader: { backgroundColor: "#E3E7EB" },
  cell: { paddingVertical: 7, paddingHorizontal: 6 },
});
const widths = ["40%", "18%", "24%", "18%"];

function Row({ cells, header = false }: { cells: readonly string[]; header?: boolean }) {
  return (
    <View wrap={false} style={header ? [styles.row, styles.columnHeader] : styles.row}>
      {cells.map((value, index) => (
        <Text key={index} style={[styles.text, styles.cell, { width: cells.length === 4 ? widths[index] : `${100 / cells.length}%` }]}>{value}</Text>
      ))}
    </View>
  );
}

export function renderTablePdf(title: string, columns: readonly string[], rows: readonly (readonly string[])[]) {
  return renderToBuffer(
    <Document title={title} language="fa">
      <Page size="A4" style={styles.page}>
        <View fixed style={styles.header}>
          <Text style={[styles.text, styles.title]}>{title}</Text>
          <Row cells={columns} header />
        </View>
        {rows.map((row, index) => <Row key={index} cells={row} />)}
        {rows.length === 0 && <Text style={styles.text}>داده‌ای برای این خروجی پیدا نشد.</Text>}
      </Page>
    </Document>,
  );
}
