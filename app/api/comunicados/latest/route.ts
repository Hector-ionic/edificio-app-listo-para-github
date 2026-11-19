import { requireRoles } from "@/lib/api"
import { storedDate, todayInBolivia } from "@/lib/dates"
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const access = await requireRoles("Admin", "Propietario", "Guardia")
    if (access.response) return access.response



    const latest = await prisma.comunicado.findFirst({
      where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(latest || {});
  } catch {
    return NextResponse.json({ error: 'Error' }, { status: 500 });
  }
}
