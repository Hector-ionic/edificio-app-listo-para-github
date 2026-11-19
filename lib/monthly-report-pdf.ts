import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { ApiError } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import type { MonthlyReportData } from "@/lib/monthly-reports";

const WIDTH = 841.89;
const HEIGHT = 595.28;
const MARGIN = 36;
const CONTENT_WIDTH = WIDTH - MARGIN * 2;
const BOTTOM = 49;
const TOP = HEIGHT - 100;
const MAX_PAGES = 500;
const MAX_TEXT = 200000;
const TEAL = rgb(0.078, 0.353, 0.4);
const INK = rgb(0.13, 0.18, 0.23);
const MUTED = rgb(0.35, 0.4, 0.45);
const BORDER = rgb(0.81, 0.86, 0.88);
const TINT = rgb(0.95, 0.97, 0.98);
const WHITE = rgb(1, 1, 1);
const months = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const moneyFormat = new Intl.NumberFormat("es-BO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const volumeFormat = new Intl.NumberFormat("es-BO", {
  maximumFractionDigits: 3,
});
const amount = (value: number) =>
  Number.isFinite(value) ? moneyFormat.format(value) : "Sin dato";
const volume = (value: number | null) =>
  value === null || !Number.isFinite(value)
    ? "Sin lectura"
    : volumeFormat.format(value);

type Column = {
  title: string;
  width: number;
  align?: "right";
  repeat?: boolean;
};
type Cell = { lines: string[]; size: number };

/** Descarga administrativa: sólo imprime los campos agregados del reporte, nunca expedientes personales. */
export async function renderMonthlyReportPdf(
  data: MonthlyReportData,
): Promise<Uint8Array> {
  if (data.gastos.length + data.unidades.length > 20000)
    throw new ApiError(
      413,
      "El período contiene demasiados registros para un único PDF. Revisa el período seleccionado.",
    );
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const charset = new Set(regular.getCharacterSet());
  const period = (months[data.mes - 1] ?? "Mes") + " " + data.anio;
  const generated = new Date(data.calculadoEn);
  const date = Number.isNaN(generated.getTime())
    ? "Fecha no registrada"
    : new Intl.DateTimeFormat("es-BO", {
        timeZone: "America/La_Paz",
        dateStyle: "short",
        timeStyle: "short",
        hourCycle: "h23",
      }).format(generated);
  document.setTitle(BRAND.name + " - Reporte mensual de expensas - " + period);
  document.setAuthor(BRAND.name);
  document.setSubject(
    "Importes orientativos, consumo y respaldo documental; pagos externos a la aplicación.",
  );
  document.setCreator(BRAND.name);
  document.setProducer(BRAND.name + " / pdf-lib");
  if (!Number.isNaN(generated.getTime())) {
    document.setCreationDate(generated);
    document.setModificationDate(generated);
  }

  function safeText(value: string | number | null | undefined) {
    const source = String(value ?? "");
    if (source.length > MAX_TEXT)
      throw new ApiError(
        413,
        "Un texto del reporte es demasiado extenso para generar el PDF. Revisa el registro de origen.",
      );
    return Array.from(
      source
        .normalize("NFC")
        .replace(/[\u2010-\u2015\u2212]/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u00a0\t\r\n]/g, " "),
    )
      .map((character) => {
        if (charset.has(character.codePointAt(0)!)) return character;
        const basic = character.normalize("NFKD").replace(/\p{M}/gu, "");
        return Array.from(basic).every((part) =>
          charset.has(part.codePointAt(0)!),
        )
          ? basic
          : "?";
      })
      .join("")
      .replace(/\s+/g, " ")
      .trim();
  }

  function wrap(
    value: string,
    font: PDFFont,
    size: number,
    width: number,
  ): string[] {
    const text = safeText(value);
    if (!text) return [""];
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      const candidate = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) {
        lines.push(line);
        line = "";
      }
      if (font.widthOfTextAtSize(word, size) <= width) {
        line = word;
        continue;
      }
      // Divide también referencias sin espacios. Cada vuelta consume un carácter.
      for (const character of Array.from(word)) {
        if (line && font.widthOfTextAtSize(line + character, size) > width) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  let page!: PDFPage;
  let y = TOP;
  function newPage() {
    if (document.getPageCount() >= MAX_PAGES)
      throw new ApiError(
        413,
        "El reporte supera el máximo de páginas de una descarga. Revisa sus textos y el período seleccionado.",
      );
    page = document.addPage();
    page.setSize(WIDTH, HEIGHT);
    page.drawRectangle({
      x: 0,
      y: HEIGHT - 9,
      width: WIDTH,
      height: 9,
      color: TEAL,
    });
    page.drawText(BRAND.name, {
      x: MARGIN,
      y: HEIGHT - 35,
      size: 16,
      font: bold,
      color: TEAL,
    });
    page.drawText("Reporte mensual de expensas", {
      x: MARGIN,
      y: HEIGHT - 58,
      size: 16,
      font: bold,
      color: INK,
    });
    page.drawText("Control de expensas y gestión residencial", {
      x: MARGIN,
      y: HEIGHT - 74,
      size: 9,
      font: regular,
      color: MUTED,
    });
    const label = safeText(period);
    page.drawText(label, {
      x: WIDTH - MARGIN - bold.widthOfTextAtSize(label, 12),
      y: HEIGHT - 35,
      size: 12,
      font: bold,
      color: INK,
    });
    const timestamp = "Generado: " + safeText(date) + " (Bolivia)";
    page.drawText(timestamp, {
      x: WIDTH - MARGIN - regular.widthOfTextAtSize(timestamp, 8.5),
      y: HEIGHT - 53,
      size: 8.5,
      font: regular,
      color: MUTED,
    });
    page.drawLine({
      start: { x: MARGIN, y: HEIGHT - 85 },
      end: { x: WIDTH - MARGIN, y: HEIGHT - 85 },
      thickness: 0.7,
      color: BORDER,
    });
    y = TOP;
  }
  function ensure(height: number) {
    if (y - height < BOTTOM) newPage();
  }
  function heading(title: string, following = 22) {
    ensure(27 + following);
    page.drawText(safeText(title), {
      x: MARGIN,
      y: y - 12,
      size: 11.5,
      font: bold,
      color: TEAL,
    });
    y -= 26;
  }
  function paragraph(text: string, size = 9.5) {
    for (const line of wrap(text, regular, size, CONTENT_WIDTH)) {
      ensure(14);
      page.drawText(line, {
        x: MARGIN,
        y: y - size,
        size,
        font: regular,
        color: MUTED,
      });
      y -= 14;
    }
    y -= 8;
  }
  function table(
    title: string,
    columns: Column[],
    rows: string[][],
    empty: string,
  ) {
    if (!rows.length) {
      heading(title);
      paragraph(empty);
      return;
    }
    const padding = 5,
      lineHeight = 11;
    const headers = columns.map((column) =>
      wrap(column.title, bold, 8.7, column.width - padding * 2),
    );
    const headerHeight =
      Math.max(...headers.map((lines) => lines.length)) * lineHeight +
      padding * 2;
    const firstRowHeight =
      Math.max(
        ...columns.map(
          (column, index) =>
            wrap(rows[0][index] ?? "", regular, 9, column.width - padding * 2)
              .length,
        ),
      ) *
        lineHeight +
      padding * 2;
    function tableStart(continued: boolean) {
      if (continued) newPage();
      heading(
        title + (continued ? " (continuación)" : ""),
        headerHeight +
          (continued || firstRowHeight > TOP - BOTTOM - headerHeight - 26
            ? 28
            : firstRowHeight),
      );
      page.drawRectangle({
        x: MARGIN,
        y: y - headerHeight,
        width: CONTENT_WIDTH,
        height: headerHeight,
        color: TEAL,
      });
      let x = MARGIN;
      headers.forEach((lines, index) => {
        lines.forEach((line, position) =>
          page.drawText(line, {
            x: x + padding,
            y: y - padding - 8.7 - position * lineHeight,
            font: bold,
            size: 8.7,
            color: WHITE,
          }),
        );
        x += columns[index].width;
      });
      y -= headerHeight;
    }
    tableStart(false);
    rows.forEach((row, rowIndex) => {
      const cells: Cell[] = columns.map((column, index) => {
        const text = safeText(row[index]);
        let size = 9;
        if (column.align === "right")
          while (
            size > 7 &&
            regular.widthOfTextAtSize(text, size) > column.width - padding * 2
          )
            size = Math.max(7, size - 0.2);
        return {
          size,
          lines: wrap(text, regular, size, column.width - padding * 2),
        };
      });
      const totalLines = Math.max(...cells.map((cell) => cell.lines.length));
      let cursor = 0;
      while (cursor < totalLines) {
        // Conserva una fila corta entera; parte sólo las filas que no caben en una página nueva.
        const rowHeight = totalLines * lineHeight + padding * 2;
        if (
          !cursor &&
          rowHeight <= TOP - BOTTOM - headerHeight - 26 &&
          rowHeight > y - BOTTOM
        )
          tableStart(true);
        let capacity = Math.floor((y - BOTTOM - padding * 2) / lineHeight);
        if (capacity < 1) {
          tableStart(true);
          capacity = Math.floor((y - BOTTOM - padding * 2) / lineHeight);
        }
        const count = Math.min(totalLines - cursor, capacity);
        const height = count * lineHeight + padding * 2;
        page.drawRectangle({
          x: MARGIN,
          y: y - height,
          width: CONTENT_WIDTH,
          height,
          color: rowIndex % 2 === 0 ? TINT : WHITE,
        });
        let x = MARGIN;
        cells.forEach((cell, index) => {
          let visible = cell.lines.slice(cursor, cursor + count);
          if (cursor && !visible.length && columns[index].repeat !== false)
            visible = cell.lines.slice(0, count);
          visible.forEach((line, position) =>
            page.drawText(line, {
              x:
                columns[index].align === "right"
                  ? x +
                    columns[index].width -
                    padding -
                    regular.widthOfTextAtSize(line, cell.size)
                  : x + padding,
              y: y - padding - cell.size - position * lineHeight,
              size: cell.size,
              font: regular,
              color: INK,
            }),
          );
          x += columns[index].width;
        });
        page.drawLine({
          start: { x: MARGIN, y: y - height },
          end: { x: WIDTH - MARGIN, y: y - height },
          thickness: 0.4,
          color: BORDER,
        });
        y -= height;
        cursor += count;
        if (cursor < totalLines) tableStart(true);
      }
    });
    y -= 10;
  }

  newPage();
  heading("Resumen del período", 112);
  const metrics = [
    ["Importe orientativo publicado", data.totalCalculado],
    ["Agua por consumo", data.aguaVariable],
    ["Parte fija de agua distribuida", data.cargosFijosAgua],
    ["Gastos comunes distribuidos", data.gastosDistribuidos],
    ["Gastos comunes aprobados", data.gastosAprobados],
    ["Gastos por aprobar", data.gastosPendientes],
  ] as const;
  const cardGap = 10,
    cardWidth = (CONTENT_WIDTH - cardGap * 2) / 3;
  metrics.forEach(([title, value], index) => {
    const x = MARGIN + (index % 3) * (cardWidth + cardGap),
      top = y - Math.floor(index / 3) * 54;
    page.drawRectangle({
      x,
      y: top - 46,
      width: cardWidth,
      height: 46,
      color: TINT,
    });
    page.drawText(title, {
      x: x + 10,
      y: top - 14,
      size: 9,
      font: regular,
      color: MUTED,
    });
    const text = "Bs " + amount(value);
    let size = 15;
    while (size > 8 && bold.widthOfTextAtSize(text, size) > cardWidth - 20)
      size -= 0.5;
    page.drawText(text, {
      x: x + 10,
      y: top - 35,
      size,
      font: bold,
      color: TEAL,
    });
  });
  y -= 116;
  paragraph(
    "Alcance: importes orientativos y registro documental. Los pagos se realizan fuera de HABINEXO, con administración. Archivar un comprobante no confirma una operación bancaria ni modifica el cálculo publicado.",
  );
  const empty =
    !data.unidades.length &&
    !data.gastos.length &&
    !data.lecturasRegistradas &&
    !data.reservas &&
    !data.mantenimientosCompletados &&
    !data.incidencias &&
    !data.unidadesConAlquilerEnMes;
  if (!empty)
    table(
      "Lecturas, documentos y actividad del mes",
      [
        { title: "Indicador", width: 310 },
        { title: "Registros", width: 100, align: "right" },
        { title: "Detalle", width: CONTENT_WIDTH - 410 },
      ],
      [
        [
          "Unidades residenciales",
          String(data.unidadesResidenciales),
          "Excluye áreas comunes",
        ],
        [
          "Cálculos mensuales publicados",
          String(data.expensas),
          "Importes conservados por unidad y período",
        ],
        [
          "Lecturas registradas / pendientes",
          data.lecturasRegistradas + " / " + data.lecturasPendientes,
          "Consumo registrado: " + volume(data.consumoM3) + " m³",
        ],
        [
          "Comprobantes recibidos / archivados",
          data.comprobantes.recibidos + " / " + data.comprobantes.archivados,
          "Revisión pendiente: " +
            data.comprobantes.pendientesRevision +
            "; por corregir: " +
            data.comprobantes.requierenCorreccion,
        ],
        [
          "Unidades publicadas sin comprobante",
          String(data.comprobantes.unidadesSinDocumento),
          "Ausencia de respaldo documental; no constituye un saldo financiero",
        ],
        [
          "Unidades con alquiler durante el mes",
          String(data.unidadesConAlquilerEnMes),
          "Conteo de unidades con un contrato que coincide con el período",
        ],
        [
          "Reservas / mantenimientos / incidencias",
          data.reservas +
            " / " +
            data.mantenimientosCompletados +
            " / " +
            data.incidencias,
          "Reservas del mes, mantenimientos completados e incidencias registradas",
        ],
      ],
      "",
    );
  if (empty) {
    heading("Disponibilidad del período");
    paragraph(
      "Sin registros de cálculos publicados, gastos comunes, lecturas ni actividad para el período seleccionado. Los valores mostrados corresponden a los datos disponibles; no se generan importes estimados ni comprobantes ficticios.",
    );
    paragraph(
      "Unidades residenciales: " +
        data.unidadesResidenciales +
        ". Lecturas registradas: " +
        data.lecturasRegistradas +
        "; pendientes: " +
        data.lecturasPendientes +
        ". Cálculos publicados: " +
        data.expensas +
        ". Comprobantes recibidos: " +
        data.comprobantes.recibidos +
        ".",
    );
  } else {
    table(
      "Servicios y gastos comunes",
      [
        { title: "Servicio", width: 128 },
        { title: "Detalle", width: 302, repeat: false },
        { title: "Importe del edificio (Bs)", width: 100, align: "right" },
        { title: "Referencia documental", width: 144, repeat: false },
        { title: "Estado", width: CONTENT_WIDTH - 674 },
      ],
      data.gastos.map((expense) => [
        expense.servicio,
        expense.descripcion,
        amount(expense.monto),
        expense.referencia || "Sin referencia",
        expense.aprobado ? "Aprobado" : "Por aprobar",
      ]),
      "No hay gastos comunes registrados en este período.",
    );
    paragraph(
      "Los importes de esta tabla corresponden al edificio. Sólo los gastos aprobados participan del reparto; los importes distribuidos se muestran por unidad a continuación.",
      8.7,
    );
    table(
      "Cálculo publicado por unidad",
      [
        { title: "Unidad", width: 132 },
        { title: "Consumo (m³)", width: 86, align: "right" },
        { title: "Agua por consumo (Bs)", width: 105, align: "right" },
        { title: "Parte fija de agua (Bs)", width: 103, align: "right" },
        { title: "Gastos comunes (Bs)", width: 103, align: "right" },
        { title: "Importe orientativo (Bs)", width: 135, align: "right" },
        { title: "Desglose conservado", width: CONTENT_WIDTH - 664 },
      ],
      data.unidades.map((unit) => [
        unit.unidad,
        volume(unit.consumoM3),
        amount(unit.aguaVariable),
        amount(unit.cargoFijoAgua),
        amount(unit.gastosComunes),
        amount(unit.importeOrientativo),
        unit.desgloseDisponible ? "Sí" : "No (histórico)",
      ]),
      "No hay cálculos mensuales publicados para las unidades de este período.",
    );
    table(
      "Respaldo documental por unidad",
      [
        { title: "Unidad", width: 245 },
        { title: "Comprobantes recibidos", width: 128, align: "right" },
        { title: "Archivados", width: 128, align: "right" },
        { title: "Pendientes de revisión", width: 136, align: "right" },
        {
          title: "Requieren corrección",
          width: CONTENT_WIDTH - 637,
          align: "right",
        },
      ],
      data.unidades.map((unit) => [
        unit.unidad,
        String(unit.comprobantes),
        String(unit.archivados),
        String(unit.pendientesRevision),
        String(unit.requierenCorreccion),
      ]),
      "No hay unidades con un cálculo publicado para detallar documentos.",
    );
  }
  const pages = document.getPages();
  pages.forEach((sheet, index) => {
    sheet.drawLine({
      start: { x: MARGIN, y: 37 },
      end: { x: WIDTH - MARGIN, y: 37 },
      thickness: 0.6,
      color: BORDER,
    });
    sheet.drawText(
      "HABINEXO | Importes orientativos y respaldo documental | Uso administrativo",
      { x: MARGIN, y: 23, size: 8, font: regular, color: MUTED },
    );
    const number = "Página " + (index + 1) + " de " + pages.length;
    sheet.drawText(number, {
      x: WIDTH - MARGIN - regular.widthOfTextAtSize(number, 8),
      y: 23,
      size: 8,
      font: regular,
      color: MUTED,
    });
  });
  const bytes = await document.save();
  if (bytes.byteLength > 4 * 1024 * 1024)
    throw new ApiError(
      413,
      "El PDF supera el tamaño de una descarga. Revisa los registros extensos del período.",
    );
  return bytes;
}
