type CsvColumn<Row> = {
  header: string;
  value: (row: Row) => string | number | boolean | null | undefined;
  preserveAsTextForExcel?: boolean;
};

function escapeCsvCell(value: string) {
  const escaped = value.replaceAll('"', '""');

  if (/[",;\n]/.test(escaped)) {
    return `"${escaped}"`;
  }

  return escaped;
}

function formatCsvValue(
  value: string | number | boolean | null | undefined,
  options?: { preserveAsTextForExcel?: boolean },
) {
  const normalized = value === null || value === undefined ? "" : String(value);

  if (options?.preserveAsTextForExcel) {
    // Excel costuma converter identificadores como "123-2026" em data.
    // Enviamos esse campo como fórmula textual apenas para colunas confiáveis.
    return escapeCsvCell(`="${normalized.replaceAll('"', '""')}"`);
  }

  return escapeCsvCell(normalized);
}

export function downloadCsv<Row>(
  filename: string,
  rows: Row[],
  columns: CsvColumn<Row>[],
) {
  const header = columns.map((column) => formatCsvValue(column.header)).join(";");
  const content = rows.map((row) =>
    columns
      .map((column) =>
        formatCsvValue(column.value(row), {
          preserveAsTextForExcel: column.preserveAsTextForExcel,
        }),
      )
      .join(";"),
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
