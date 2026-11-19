import { NextResponse } from "next/server";
import { apiError, requireRoles } from "@/lib/api";
async function disabled() {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    return NextResponse.json(
      {
        error:
          "La conciliación bancaria está fuera del alcance. El sistema calcula importes y conserva comprobantes documentales.",
      },
      { status: 410 },
    );
  } catch (error) {
    return apiError(error);
  }
}
export const GET = disabled;
export const POST = disabled;
export const PATCH = disabled;
