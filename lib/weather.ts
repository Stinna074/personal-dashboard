import "server-only";
import { cfg } from "@/lib/config";
import { TIME_ZONE } from "@/lib/dates";

// Weather for your place (Settings > You) from Open-Meteo. No API key needed.
// Open-Meteo data is CC BY 4.0; the free API is for non-commercial use (open-meteo.com/en/terms).
// Change the place on the Settings page (or WEATHER_LAT / WEATHER_LON / WEATHER_PLACE in .env.local).
const lat = () => cfg("WEATHER_LAT");
const lon = () => cfg("WEATHER_LON");
export const weatherPlace = () => cfg("WEATHER_PLACE") ?? "";

export type Weather = {
  temp: number;
  feelsLike: number;
  wind: number; // km/h
  code: number;
  label: string;
  icon: string;
  max: number;
  min: number;
  rainChance: number;
  sunrise: string; // HH:mm
  sunset: string; // HH:mm
};

// WMO weather codes -> short text and emoji.
const CODES: Record<number, [string, string]> = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Rain showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Violent showers", "⛈️"],
  85: ["Snow showers", "🌨️"],
  86: ["Snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm, hail", "⛈️"],
  99: ["Thunderstorm, hail", "⛈️"],
};

export async function getWeather(): Promise<Weather | null> {
  if (!lat() || !lon()) return null;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat()}&longitude=${lon()}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
    `&timezone=${encodeURIComponent(TIME_ZONE)}&forecast_days=1`;
  try {
    // Cache for 15 minutes so we don't call the API on every page load.
    const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = await res.json();
    const code: number = data.current.weather_code;
    const [label, icon] = CODES[code] ?? ["Unknown", "🌡️"];
    return {
      temp: Math.round(data.current.temperature_2m),
      feelsLike: Math.round(data.current.apparent_temperature),
      wind: Math.round(data.current.wind_speed_10m),
      code,
      label,
      icon,
      max: Math.round(data.daily.temperature_2m_max[0]),
      min: Math.round(data.daily.temperature_2m_min[0]),
      rainChance: data.daily.precipitation_probability_max[0] ?? 0,
      sunrise: String(data.daily.sunrise[0]).slice(11, 16),
      sunset: String(data.daily.sunset[0]).slice(11, 16),
    };
  } catch {
    return null; // offline or API down: the card shows a friendly message
  }
}
