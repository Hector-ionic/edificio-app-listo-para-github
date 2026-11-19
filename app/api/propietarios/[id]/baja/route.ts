import { NextResponse } from "next/server"
import { requireRoles, apiError } from "@/lib/api"
import { BajaSchema, deactivateOwner } from "@/lib/ownership"
import { serializable } from "@/lib/transaction"
import { assertRentalWriteOrigin } from "@/lib/rental-access"
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    assertRentalWriteOrigin(request)
    const { id } = await params, input = BajaSchema.parse(await request.json())
    return NextResponse.json(await serializable(tx => deactivateOwner(tx, id, input, access.user.id)), { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}
