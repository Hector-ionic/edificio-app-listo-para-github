import { requireRoles, apiError } from "@/lib/api";
import { backupFile } from "@/lib/backups";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { name, data } = await backupFile((await params).id);
    return new Response(new Blob([new Uint8Array(data)]).stream(), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="' + name + '"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
