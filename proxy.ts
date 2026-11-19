import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { normalizeRole } from "@/lib/roles";

// Filtro inicial. Los layouts y las API consultan además la cuenta actual
// para revocar sesiones y comprobar permisos contra la base de datos.
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname !== "/dashboard" && !pathname.startsWith("/dashboard/"))
    return NextResponse.next();

  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const token = secret
    ? await getToken({
        req: request,
        secret,
        secureCookie: request.nextUrl.protocol === "https:",
      })
    : null;
  const role = normalizeRole(typeof token?.role === "string" ? token.role : null);
  if (!role || typeof token?.id !== "string")
    return NextResponse.redirect(new URL("/login", request.url));

  const home = `/dashboard/${role.toLowerCase()}`;
  if (pathname !== home && !pathname.startsWith(home + "/"))
    return NextResponse.redirect(new URL(home, request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*"] };
