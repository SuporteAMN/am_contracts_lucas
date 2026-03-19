import * as XLSX from "xlsx";

type ExcelColumn<Row> = {
  header: string;
  value: (row: Row) => string | number | boolean | null | undefined;
  width?: number;
};

export function downloadExcelTable<Row>(
  filename: string,
  rows: Row[],
  columns: ExcelColumn<Row>[],
  options?: { worksheetName?: string },
) {
  const worksheetName = options?.worksheetName ?? "Dados";
  const data = rows.map((row) =>
    Object.fromEntries(
      columns.map((column) => {
        const value = column.value(row);
        return [column.header, value === null || value === undefined ? "" : value];
      }),
    ),
  );

  const worksheet = XLSX.utils.json_to_sheet(data, {
    header: columns.map((column) => column.header),
  });

  worksheet["!cols"] = columns.map((column) => ({
    wch: column.width ?? Math.max(column.header.length + 2, 16),
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, worksheetName);
  XLSX.writeFileXLSX(workbook, filename);
}
