import { NextResponse, type NextRequest } from "next/server";
import { ingestHealth } from "@/lib/health/ingest";
import { timingSafeEqual } from "@/lib/auth";
import { cfg, ensureConfig } from "@/lib/config";

// Receives Apple Health data from your iPhone (Health Auto Export or an Apple Shortcut).
// It does not use the login cookie: the phone sends the secret health token (Settings page, or HEALTH_TOKEN in .env.local) instead,
// as the header "Authorization: Bearer <token>". A token in the URL is refused, because URLs end up in logs.
export async function POST(request: NextRequest) {
  await ensureConfig();
  const expected = cfg("HEALTH_TOKEN");
  if (!expected || expected.length < 16) {
    return NextResponse.json({ error: "Set a health token (16+ characters) on the Settings page." }, { status: 503 });
  }
  if (request.nextUrl.searchParams.has("token")) {
    return NextResponse.json({ error: "Send the token as the header \"Authorization: Bearer <token>\", not in the URL." }, { status: 401 });
  }
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!timingSafeEqual(given, expected)) return NextResponse.json({ error: "Wrong token" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const result = await ingestHealth(body);
  return NextResponse.json({ ok: true, ...result });
}
