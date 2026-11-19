import { NextResponse } from "next/server";
import { validBankSignature } from "@/lib/internal-auth";
import { importBankMovements } from "@/lib/bank-reconciliation";
import { BankBatchSchema } from "@/types/automatizacion";
import { apiError } from "@/lib/api";
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 1000000)
    return NextResponse.json(
      { error: "Carga demasiado grande" },
      { status: 413 },
    );
  if (
    !validBankSignature(
      raw,
      req.headers.get("x-bank-signature"),
      req.headers.get("x-bank-timestamp"),
    )
  )
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  try {
    return NextResponse.json(
      await importBankMovements(BankBatchSchema.parse(JSON.parse(raw)), null),
    );
  } catch (error) {
    return apiError(error);
  }
}
