export function encodeCsv(data: readonly (readonly (string | number | bigint)[])[]) {
  const csv = data.map(row => row.map(value => {
    const field = typeof value === "string" && /^[\s\uFEFF]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(value) ? `'${value}` : String(value);
    return `"${field.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  return `\uFEFF${csv}`;
}
