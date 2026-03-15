type CsvColumn<Row> = {
  header: string;
  value: (row: Row) => string | number | boolean | null | undefined;
};

function escapeCsvValue(value: string | number | boolean | null | undefined) {
  const normalized = value === null || value === undefined ? "" : String(value);
  const escaped = normalized.replaceAll('"', '""');

  if (/[",;\n]/.test(escaped)) {
    return `"${escaped}"`;
  }

  return escaped;
}

export function downloadCsv<Row>(
  filename: string,
  rows: Row[],
  columns: CsvColumn<Row>[],
) {
  const header = columns.map((column) => escapeCsvValue(column.header)).join(";");
  const content = rows.map((row) =>
    columns.map((column) => escapeCsvValue(column.value(row))).join(";"),
  );

  const csv = [header, ...content].join("\n");
  const blob = new Blob(["\ufeff", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
