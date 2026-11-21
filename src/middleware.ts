import { NextResponse, type NextRequest } from "next/server";
import { crossSiteBlocked } from "@/lib/origin-check";

export function middleware(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (crossSiteBlocked(req.method, req.headers.get("origin"), host)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
