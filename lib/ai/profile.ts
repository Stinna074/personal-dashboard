import "server-only";
import { cfg } from "@/lib/config";

/**
 * Who the dashboard belongs to, for Claude's instructions. The name and the short "About you"
 * text come from Settings, so nothing personal is written in the code.
 */
export function userProfile() {
  const name = cfg("USER_NAME")?.trim() || "the user";
  const about = cfg("USER_ABOUT")?.trim().slice(0, 1000) ?? "";
  const place = cfg("WEATHER_PLACE")?.trim() ?? "";
  const lines = [about ? `What ${name} wrote about themselves: ${about}` : "", place ? `${name} lives in or near ${place}.` : ""].filter(Boolean);
  return { name, context: lines.join("\n") };
}
