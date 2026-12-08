import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";

// Sends you to /login until you have entered the password.
export async function proxy(request: NextRequest) {
  // The phone posts health data with its own secret token (checked in the route itself).
  if (request.nextUrl.pathname === "/api/health/ingest") return NextResponse.next();

  const ok = await isValidSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  const url = new URL("/login", request.url);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the login page, Next.js internals and static files.
  // Files under /api (like trade screenshots in /api/uploads) always need the password, whatever their extension.
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico|(?!api/).*\\.(?:png|svg|ico|webmanifest)$).*)"],
};
