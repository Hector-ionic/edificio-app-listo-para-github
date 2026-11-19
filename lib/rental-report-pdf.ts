import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import { BRAND } from "@/lib/brand"
import { ApiError } from "@/lib/api"
import type { RentalReport } from "@/lib/rental-reports"

const WIDTH = 841.89, HEIGHT = 595.28, MARGIN = 36, BOTTOM = 45, TOP = 497
const CONTENT = WIDTH - MARGIN * 2
const TEAL = rgb(0.078, 0.353, 0.4), INK = rgb(0.13, 0.18, 0.23), MUTED = rgb(0.35, 0.4, 0.45)
const BORDER = rgb(0.81, 0.86, 0.88), TINT = rgb(0.95, 0.97, 0.98), WHITE = rgb(1, 1, 1)

/** Exporta el mismo conjunto autorizado y filtrado de la consulta JSON. */
export async function renderRentalReportPdf(report: RentalReport): Promise<Uint8Array> {
  if (report.alquileres.length > 10000) throw new ApiError(413, "Acota el reporte antes de descargarlo")
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const charset = new Set(regular.getCharacterSet())
  doc.setTitle(`${BRAND.name} - Reporte de alquileres - ${report.fechaCorte}`)
  doc.setAuthor(BRAND.name)
  doc.setCreator(BRAND.name)
  doc.setSubject("Copropietarios, departamentos y duración de alquileres al corte en Bolivia")
  doc.setProducer(`${BRAND.name} / pdf-lib`)
  function safeText(value: unknown) {
    const text = String(value ?? "")
    if (text.length > 200000) throw new ApiError(413, "Un texto del reporte es demasiado extenso")
    return Array.from(text.normalize("NFC").replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " "))
      .map(character => {
        if (charset.has(character.codePointAt(0)!)) return character
        const basic = character.normalize("NFKD").replace(/\p{M}/gu, "")
        return Array.from(basic).every(part => charset.has(part.codePointAt(0)!)) ? basic : "?"
      }).join("").trim()
  }
  function wrap(value: unknown, font: PDFFont, size: number, width: number) {
    const text = safeText(value)
    if (!text) return [""]
    const lines: string[] = []
    let line = ""
    for (const word of text.split(" ")) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= width) { line = candidate; continue }
      if (line) { lines.push(line); line = "" }
      for (const char of Array.from(word)) {
        if (line && font.widthOfTextAtSize(line + char, size) > width) { lines.push(line); line = "" }
        line += char
      }
    }
    if (line) lines.push(line)
    return lines
  }
  let page: PDFPage, y = TOP
  function newPage() {
    if (doc.getPageCount() >= 500) throw new ApiError(413, "El reporte supera el máximo de páginas; acota los filtros")
    page = doc.addPage([WIDTH, HEIGHT])
    page.drawRectangle({ x: 0, y: HEIGHT - 9, width: WIDTH, height: 9, color: TEAL })
    page.drawText(BRAND.name, { x: MARGIN, y: HEIGHT - 35, font: bold, size: 16, color: TEAL })
    page.drawText("Reporte de alquileres", { x: MARGIN, y: HEIGHT - 58, font: bold, size: 16, color: INK })
    const cutoff = safeText(`Corte ${report.fechaCorte} (Bolivia)`)
    page.drawText(cutoff, { x: WIDTH - MARGIN - regular.widthOfTextAtSize(cutoff, 10), y: HEIGHT - 35, font: regular, size: 10, color: INK })
    page.drawText("Copropietarios y departamentos alquilados", { x: MARGIN, y: HEIGHT - 74, font: regular, size: 9, color: MUTED })
    page.drawLine({ start: { x: MARGIN, y: HEIGHT - 85 }, end: { x: WIDTH - MARGIN, y: HEIGHT - 85 }, thickness: 0.7, color: BORDER })
    y = TOP
  }
  function paragraph(value: unknown) {
    for (const line of wrap(value, regular, 9, CONTENT)) {
      if (y - 14 < BOTTOM) newPage()
      page.drawText(line, { x: MARGIN, y: y - 9, font: regular, size: 9, color: MUTED })
      y -= 14
    }
    y -= 6
  }
  newPage()
  paragraph(`Alquileres: ${report.resumen.totalAlquileres}. Vigentes: ${report.resumen.vigentes}. Programados: ${report.resumen.programados}. Finalizados: ${report.resumen.finalizados}. Departamentos: ${report.resumen.unidades}.`)
  paragraph("La salida es exclusiva: ese día termina el alquiler. Días pactados: ingreso a salida registrada. Días transcurridos: ingreso hasta la fecha de corte o salida, lo que ocurra primero; contratos futuros tienen cero días transcurridos.")
  const filters = Object.entries(report.filtros).filter(([, value]) => value).map(([key, value]) => {
    if (key === "unidadId") return "Departamento: " + (report.opciones.unidades.find(unit => unit.id === value)?.numeroNombre ?? value)
    if (key === "copropietarioId") {
      const owner = report.opciones.copropietarios.find(person => person.id === value)
      return "Copropietario: " + (owner ? `${owner.nombres} ${owner.apellidos}` : value)
    }
    const labels: Record<string, string> = { estado: "Estado", busqueda: "Búsqueda", fechaDesde: "Desde", fechaHasta: "Hasta" }
    return `${labels[key] ?? key}: ${value}`
  })
  paragraph(filters.length ? "Consulta: " + filters.join("; ") : "Consulta: todos los alquileres autorizados para esta cuenta.")
  const columns = [
    { title: "Copropietarios", width: 166 }, { title: "Departamento", width: 85 }, { title: "Inquilino", width: 180 },
    { title: "Ingreso", width: 68 }, { title: "Salida exclusiva", width: 70 }, { title: "Días pactados", width: 60 },
    { title: "Días transcurridos", width: 72 }, { title: "Estado al corte", width: CONTENT - 701 },
  ]
  const padding = 5, lineHeight = 10.5
  const headerLines = columns.map(col => wrap(col.title, bold, 8.5, col.width - padding * 2))
  const headerHeight = Math.max(...headerLines.map(lines => lines.length)) * lineHeight + padding * 2
  function tableHeader(nextPage = false) {
    if (nextPage || y - headerHeight - 31 < BOTTOM) newPage()
    page.drawRectangle({ x: MARGIN, y: y - headerHeight, width: CONTENT, height: headerHeight, color: TEAL })
    let x = MARGIN
    headerLines.forEach((lines, index) => {
      lines.forEach((line, i) => page.drawText(line, { x: x + padding, y: y - padding - 8.5 - i * lineHeight, font: bold, size: 8.5, color: WHITE }))
      x += columns[index].width
    })
    y -= headerHeight
  }
  if (!report.alquileres.length) paragraph("No hay alquileres que coincidan con esta consulta.")
  else {
    tableHeader()
    report.alquileres.forEach((row, index) => {
      const values = [row.copropietarios.map(owner => `${owner.nombres} ${owner.apellidos}`).join("; ") || "Sin propietario vinculado",
        row.unidad.numeroNombre, `${row.inquilino.nombres} ${row.inquilino.apellidos}`, row.fechaInicio,
        row.fechaFin ?? "Sin salida", row.duracionDias ?? "Sin plazo", row.duracionTranscurridaDias, row.estado]
      const cells = values.map((value, cell) => wrap(value, regular, 8.5, columns[cell].width - padding * 2))
      const total = Math.max(...cells.map(lines => lines.length))
      const height = total * lineHeight + padding * 2
      if (height <= TOP - BOTTOM - headerHeight && height > y - BOTTOM) tableHeader(true)
      let cursor = 0
      while (cursor < total) {
        let capacity = Math.floor((y - BOTTOM - padding * 2) / lineHeight)
        if (capacity < 1) { tableHeader(true); capacity = Math.floor((y - BOTTOM - padding * 2) / lineHeight) }
        const count = Math.min(total - cursor, capacity), blockHeight = count * lineHeight + padding * 2
        page.drawRectangle({ x: MARGIN, y: y - blockHeight, width: CONTENT, height: blockHeight, color: index % 2 ? WHITE : TINT })
        let x = MARGIN
        cells.forEach((lines, cell) => {
          const visible = lines.slice(cursor, cursor + count)
          const repeated = cursor && !visible.length ? lines.slice(0, count) : visible
          repeated.forEach((line, i) => page.drawText(line, { x: x + padding, y: y - padding - 8.5 - i * lineHeight, font: regular, size: 8.5, color: INK }))
          x += columns[cell].width
        })
        page.drawLine({ start: { x: MARGIN, y: y - blockHeight }, end: { x: WIDTH - MARGIN, y: y - blockHeight }, thickness: 0.4, color: BORDER })
        y -= blockHeight
        cursor += count
        if (cursor < total) tableHeader(true)
      }
    })
  }
  doc.getPages().forEach((sheet, index) => {
    sheet.drawLine({ start: { x: MARGIN, y: 34 }, end: { x: WIDTH - MARGIN, y: 34 }, thickness: 0.5, color: BORDER })
    sheet.drawText(`${BRAND.name} | Alquileres | Consulta según permisos de la cuenta`, { x: MARGIN, y: 22, font: regular, size: 8, color: MUTED })
    const label = `Página ${index + 1} de ${doc.getPageCount()}`
    sheet.drawText(label, { x: WIDTH - MARGIN - regular.widthOfTextAtSize(label, 8), y: 22, font: regular, size: 8, color: MUTED })
  })
  return doc.save()
}
