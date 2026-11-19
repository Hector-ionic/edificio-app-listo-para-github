import { dateKey, storedDate, todayInBolivia } from "@/lib/dates";
export const DAY = 86400000;
export function currentPeriod(now = new Date()) {
  const [anio, mes] = todayInBolivia(now).split("-").map(Number);
  return { mes, anio };
}
export function previousPeriod(mes: number, anio: number) {
  return mes === 1 ? { mes: 12, anio: anio - 1 } : { mes: mes - 1, anio };
}
export function daysBetween(a: string | Date, b: string | Date) {
  return Math.round(
    (storedDate(dateKey(b)).getTime() - storedDate(dateKey(a)).getTime()) / DAY,
  );
}
export function nextMaintenanceDate(
  from: Date,
  interval: number,
  today: string,
) {
  const elapsed = daysBetween(from, today);
  return new Date(
    from.getTime() +
      Math.max(1, Math.floor(elapsed / interval) + 1) * interval * DAY,
  );
}
export function reminderBucket(
  due: string | Date,
  today: string,
  advance: number,
  frequency: number,
) {
  const elapsed = daysBetween(due, today);
  if (elapsed < 0 && elapsed >= -advance) return "antes";
  if (elapsed === 0) return "vence";
  if (elapsed >= frequency)
    return "mora-" + Math.floor(elapsed / frequency) * frequency;
  return null;
}
export function normalizedReference(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return (
    '"' +
    (/^[=+\-@\t\r]/.test(text) ? "'" : "") +
    text.replaceAll('"', '""') +
    '"'
  );
}
export function consumptionWarning(
  current: number,
  previous: number,
  threshold: number,
) {
  return previous > 0 && current > previous * (1 + threshold / 100);
}
export function numericCandidates(text: string) {
  return [
    ...new Set(
      (text.match(/\d+(?:[.,]\d{1,3})?/g) ?? []).map((x) =>
        Number(x.replace(",", ".")),
      ),
    ),
  ].filter(Number.isFinite);
}
