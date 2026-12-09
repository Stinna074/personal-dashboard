"use server";

import { revalidatePath } from "next/cache";
import { saveConfig } from "@/lib/config";
import { saveModulesOff } from "@/lib/modules";
import { markOnboarded } from "@/lib/onboarding";
import { removeDemoData, findDemoData } from "@/lib/demo";
import { MODULE_KEYS, type ModuleKey } from "@/lib/module-list";

export type Place = { name: string; detail: string; lat: number; lon: number };

/** Looks up a town with the free Open-Meteo geocoding service (only the typed name is sent). */
export async function findPlace(query: string): Promise<{ places: Place[]; error?: string }> {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return { places: [] };
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { places: [], error: "The place search is not available right now." };
    const data = (await res.json()) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] };
    return {
      places: (data.results ?? []).map((r) => ({
        name: r.name,
        detail: [r.admin1, r.country].filter(Boolean).join(", "),
        lat: Math.round(r.latitude * 10_000) / 10_000,
        lon: Math.round(r.longitude * 10_000) / 10_000,
      })),
    };
  } catch {
    return { places: [], error: "Could not reach the place search. Check the internet connection." };
  }
}

export async function savePlace(place: Place | null) {
  await saveConfig("WEATHER_PLACE", place?.name ?? null);
  await saveConfig("WEATHER_LAT", place ? String(place.lat) : null);
  await saveConfig("WEATHER_LON", place ? String(place.lon) : null);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function finishOnboarding(input: { name: string; place: Place | null; on: string[]; examples: "keep" | "remove" }) {
  const name = input.name.trim().slice(0, 40);
  if (!name) return { error: "Fill in your name, or a nickname." };
  await saveConfig("USER_NAME", name);
  if (input.place) await savePlace(input.place);
  const on = new Set(input.on);
  await saveModulesOff(MODULE_KEYS.filter((k) => !on.has(k)) as ModuleKey[]);
  if (input.examples === "remove") {
    const groups = await findDemoData();
    if (groups.length) await removeDemoData(groups.map((g) => g.key));
  }
  await markOnboarded();
  revalidatePath("/", "layout");
  return { ok: true };
}
