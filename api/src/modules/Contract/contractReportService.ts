import ExcelJS from "exceljs";

import { contractRepository } from "./contractRepository.js";

type ReportRow = {
  contractNumber: string;
  title: string;
  contractedParty: string;
  endDate: Date;
  daysRemaining: number;
};

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function formatTodayForFileName() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDaysRemaining(endDate: Date, today: Date) {
  return Math.ceil(
    (endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
}

function toneForDaysRemaining(daysRemaining: number) {
  if (daysRemaining <= 45) {
    return {
      fill: "FFFDE2E2",
      font: "FFB42318",
    };
  }

  if (daysRemaining <= 90) {
    return {
      fill: "FFFFEDD5",
      font: "FFC2410C",
    };
  }

  if (daysRemaining <= 180) {
    return {
      fill: "FFFEF3C7",
      font: "FFB45309",
    };
  }

  return {
    fill: "FFF8FAFC",
    font: "FF123157",
  };
}

export const contractReportService = {
  async generateExpiringContractsWorkbook() {
    const today = startOfToday();
    const contracts = await contractRepository.findActiveOrSuspendedContracts();

    const rows: ReportRow[] = contracts
      .map((contract) => ({
        contractNumber: contract.contractNumber ?? "Sem número",
        title: contract.title,
        contractedParty: contract.parties[0]?.partner.name ?? "Não informado",
        endDate: contract.endDate,
        daysRemaining: getDaysRemaining(contract.endDate, today),
      }))
      .filter((contract) => contract.daysRemaining >= 0)
      .sort((left, right) => left.endDate.getTime() - right.endDate.getTime());

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "AdMirabilis Contracts";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Vigencias");

    worksheet.columns = [
      { header: "Numero", key: "contractNumber", width: 18 },
      { header: "Titulo", key: "title", width: 42 },
      { header: "Contratado", key: "contractedParty", width: 34 },
      { header: "Vencimento", key: "endDate", width: 16 },
      { header: "Dias restantes", key: "daysRemaining", width: 16 },
    ];

    worksheet.mergeCells("A1:E1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = "Relatorio de contratos vigentes";
    titleCell.font = { bold: true, size: 16, color: { argb: "FF123157" } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };

    worksheet.mergeCells("A2:E2");
    const subtitleCell = worksheet.getCell("A2");
    subtitleCell.value = `Emitido em ${formatTodayForFileName()} | Ordenado por vencimento mais proximo`;
    subtitleCell.font = { italic: true, color: { argb: "FF52667D" } };
    subtitleCell.alignment = { vertical: "middle", horizontal: "left" };

    const headerRow = worksheet.getRow(4);
    headerRow.values = [
      "Numero",
      "Titulo",
      "Contratado",
      "Vencimento",
      "Dias restantes",
    ];
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF123157" },
    };

    headerRow.eachCell((cell) => {
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });

    rows.forEach((row, index) => {
      const excelRow = worksheet.getRow(index + 5);
      excelRow.getCell(1).value = row.contractNumber;
      excelRow.getCell(2).value = row.title;
      excelRow.getCell(3).value = row.contractedParty;
      excelRow.getCell(4).value = row.endDate;
      excelRow.getCell(5).value = row.daysRemaining;

      excelRow.getCell(1).numFmt = "@";
      excelRow.getCell(4).numFmt = "dd/mm/yyyy";

      const tone = toneForDaysRemaining(row.daysRemaining);

      excelRow.eachCell((cell) => {
        cell.alignment = { vertical: "middle", horizontal: "left" };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: tone.fill },
        };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
        cell.font = {
          color: { argb: tone.font },
        };
      });

      excelRow.getCell(5).alignment = {
        vertical: "middle",
        horizontal: "center",
      };
    });

    worksheet.autoFilter = {
      from: "A4",
      to: "E4",
    };
    worksheet.views = [{ state: "frozen", ySplit: 4 }];

    const buffer = await workbook.xlsx.writeBuffer();

    return {
      fileName: `contratos-vigentes-${formatTodayForFileName()}.xlsx`,
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(buffer),
      totalContracts: rows.length,
    };
  },
};
