import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api";

// Deja margen para multipart por debajo del límite de 4,5 MB de Vercel Functions.
export const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;
export const receiptMetadata = {
  id: true,
  expensaId: true,
  usuarioId: true,
  archivoNombre: true,
  archivoTipo: true,
  referencia: true,
  observacion: true,
  estado: true,
  notaRevision: true,
  revisadoEn: true,
  createdAt: true,
} as const;

export function receiptFile(
  bytes: Uint8Array,
  mimeType: string,
  originalName: string,
) {
  if (!bytes.length || bytes.length > MAX_RECEIPT_BYTES)
    throw new ApiError(400, "Adjunta un documento de hasta 4 MB");
  const signature = Buffer.from(bytes);
  const valid =
    mimeType === "application/pdf"
      ? signature.subarray(0, 5).toString() === "%PDF-"
      : mimeType === "image/png"
        ? signature
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : mimeType === "image/jpeg"
          ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          : mimeType === "image/webp"
            ? signature.subarray(0, 4).toString() === "RIFF" &&
              signature.subarray(8, 12).toString() === "WEBP"
            : false;
  if (!valid)
    throw new ApiError(
      400,
      "El archivo debe ser un PDF, PNG, JPEG o WebP válido",
    );
  const extension = {
    "application/pdf": ".pdf",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
  }[mimeType];
  const base =
    originalName
      .replace(/\.[^.]*$/, "")
      .replace(/[^\p{L}\p{N} ._-]/gu, "_")
      .trim()
      .slice(0, 100) || "comprobante";
  return {
    archivoNombre: base + extension,
    archivoTipo: mimeType,
    archivoDatos: signature.toString("base64"),
    archivoSha256: createHash("sha256").update(signature).digest("hex"),
  };
}
