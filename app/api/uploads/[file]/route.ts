import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  // Second lock behind the proxy: screenshots are only served to a logged-in browser.
  if (!(await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value))) {
    return new Response("Not logged in", { status: 401 });
  }
  const { file } = await params;
  // Only plain file names like "abc.png", so nobody can read other folders.
  if (!/^[a-zA-Z0-9-]+\.(png|jpg|webp|gif)$/.test(file)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path.join(process.cwd(), "uploads", file));
    return new Response(data, {
      headers: { "Content-Type": TYPES[file.split(".").pop()!], "Cache-Control": "private, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
