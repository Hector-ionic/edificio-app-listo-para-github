import { NextResponse } from "next/server";
import { validInternalToken, validCronToken } from "@/lib/internal-auth";
import { runAutomationCycle } from "@/lib/automation";
import { apiError } from "@/lib/api";
export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!validCronToken(req.headers.get("authorization")))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return executeCycle();
}
export async function POST(req: Request) {
  if (!validInternalToken(req.headers.get("authorization")))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return executeCycle();
}
async function executeCycle() {
  try {
    return NextResponse.json(await runAutomationCycle());
  } catch (error) {
    return apiError(error);
  }
}
