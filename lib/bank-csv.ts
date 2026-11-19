import { BankEntrySchema } from "@/types/automatizacion";
export function parseBankCsv(text: string) {
  if (text.length > 1000000) throw new Error("El archivo supera 1 MB");
  const separator = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && char === separator) {
      row.push(cell.trim());
      cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("El CSV contiene comillas sin cerrar");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const header = rows.shift()?.map((h) => h.replace(/^\uFEFF/, ""));
  const columns = ["externoId", "referencia", "monto", "fecha", "moneda"];
  if (
    !header ||
    header.length !== 5 ||
    new Set(header).size !== 5 ||
    columns.some((c) => !header.includes(c))
  )
    throw new Error(
      "Columnas requeridas: externoId,referencia,monto,fecha,moneda",
    );
  if (!rows.length || rows.length > 2000)
    throw new Error("Importa entre 1 y 2000 movimientos");
  return rows.map((r, index) => {
    if (r.length !== 5)
      throw new Error(
        "Fila " + (index + 2) + ": cantidad de columnas inválida",
      );
    const data = Object.fromEntries(header.map((h, i) => [h, r[i]]));
    const parsed = BankEntrySchema.safeParse({
      ...data,
      monto: Number(data.monto.replace(",", ".")),
    });
    if (!parsed.success)
      throw new Error(
        "Fila " +
          (index + 2) +
          ": revisa importe, fecha AAAA-MM-DD y moneda BOB",
      );
    return parsed.data;
  });
}
