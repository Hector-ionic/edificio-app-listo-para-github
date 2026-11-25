import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { AdminReport } from "@/lib/admin-reports";

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const LEFT = 32;
const RIGHT = PAGE_WIDTH - 32;
const BOTTOM = 40;

function fit(value: string | number, maxChars: number) {
  const text = String(value ?? "").replace(/[\r\n]+/g, " ");
  return text.length > maxChars
    ? `${text.slice(0, Math.max(1, maxChars - 3))}...`
    : text;
}

export async function renderAdminReportPdf(report: AdminReport) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const rowsPerPage = 21;
  const pageCount = Math.max(1, Math.ceil(report.filas.length / rowsPerPage));
  const columnWidth = (RIGHT - LEFT) / Math.max(1, report.columnas.length);
  const fontSize = Math.max(5.5, Math.min(8, columnWidth / 8.2));

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 12,
      width: PAGE_WIDTH,
      height: 12,
      color: rgb(0.05, 0.36, 0.42),
    });
    page.drawText(report.titulo, {
      x: LEFT,
      y: PAGE_HEIGHT - 44,
      size: 16,
      font: bold,
      color: rgb(0.08, 0.18, 0.22),
    });
    page.drawText(`Período: ${report.fechaDesde} al ${report.fechaHasta}`, {
      x: LEFT,
      y: PAGE_HEIGHT - 63,
      size: 9,
      font: regular,
      color: rgb(0.28, 0.35, 0.38),
    });
    page.drawText(
      `Generado: ${report.generadoEn.slice(0, 16).replace("T", " ")} UTC`,
      {
        x: LEFT,
        y: PAGE_HEIGHT - 78,
        size: 8,
        font: regular,
        color: rgb(0.38, 0.43, 0.46),
      },
    );

    if (pageIndex === 0) {
      const summary = report.resumen
        .map((item) => `${item.nombre}: ${item.valor}`)
        .join("   |   ");
      const summaryLines = summary.match(/.{1,110}(?:\s|$)/g) ?? [summary];
      let summaryY = PAGE_HEIGHT - 100;
      for (const line of summaryLines.slice(0, 2)) {
        page.drawText(line.trim(), {
          x: LEFT,
          y: summaryY,
          size: 8,
          font: bold,
          color: rgb(0.05, 0.36, 0.42),
        });
        summaryY -= 12;
      }
    }

    let y = PAGE_HEIGHT - (pageIndex === 0 ? 136 : 105);
    const headerHeight = 22;
    page.drawRectangle({
      x: LEFT,
      y: y - 4,
      width: RIGHT - LEFT,
      height: headerHeight,
      color: rgb(0.88, 0.93, 0.94),
    });
    report.columnas.forEach((column, index) => {
      page.drawText(fit(column, Math.floor(columnWidth / (fontSize * 0.52))), {
        x: LEFT + index * columnWidth + 4,
        y: y + 4,
        size: fontSize,
        font: bold,
        color: rgb(0.08, 0.22, 0.26),
      });
    });
    y -= headerHeight;

    const start = pageIndex * rowsPerPage;
    const pageRows = report.filas.slice(start, start + rowsPerPage);
    pageRows.forEach((row, rowIndex) => {
      if (rowIndex % 2 === 1)
        page.drawRectangle({
          x: LEFT,
          y: y - 4,
          width: RIGHT - LEFT,
          height: 19,
          color: rgb(0.96, 0.97, 0.97),
        });
      row.forEach((cell, columnIndex) => {
        page.drawText(fit(cell, Math.floor(columnWidth / (fontSize * 0.48))), {
          x: LEFT + columnIndex * columnWidth + 4,
          y: y + 2,
          size: fontSize,
          font: regular,
          color: rgb(0.16, 0.2, 0.22),
        });
      });
      y -= 19;
    });

    if (pageIndex === pageCount - 1) {
      const noteY = Math.max(BOTTOM + 22, y - 8);
      const noteLines = report.nota.match(/.{1,135}(?:\s|$)/g) ?? [report.nota];
      noteLines.slice(0, 2).forEach((line, index) => {
        page.drawText(fit(line.trim(), 135), {
          x: LEFT,
          y: noteY - index * 11,
          size: 7,
          font: regular,
          color: rgb(0.35, 0.39, 0.41),
        });
      });
    }

    page.drawLine({
      start: { x: LEFT, y: BOTTOM },
      end: { x: RIGHT, y: BOTTOM },
      thickness: 0.5,
      color: rgb(0.78, 0.82, 0.83),
    });
    page.drawText("HABINEXO - Reporte interno", {
      x: LEFT,
      y: 24,
      size: 7,
      font: regular,
      color: rgb(0.42, 0.46, 0.48),
    });
    page.drawText(`${pageIndex + 1} / ${pageCount}`, {
      x: RIGHT - 34,
      y: 24,
      size: 7,
      font: regular,
      color: rgb(0.42, 0.46, 0.48),
    });
  }
  return pdf.save();
}
