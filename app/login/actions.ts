"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, createSessionToken, timingSafeEqual } from "@/lib/auth";

// Brake on guessing: after 10 wrong passwords within 15 minutes, logging in pauses until
// the oldest of those tries is 15 minutes old. Kept in memory, so a restart clears it.
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 10;
const failures: number[] = [];

function minutesLocked(now: number): number {
  while (failures.length && now - failures[0] > WINDOW_MS) failures.shift();
  return failures.length >= MAX_FAILURES ? Math.ceil((WINDOW_MS - (now - failures[0])) / 60_000) : 0;
}

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return "APP_PASSWORD is not set in .env.local. See the README.";

  const locked = minutesLocked(Date.now());
  if (locked) return `Too many wrong tries. Wait ${locked} minute${locked === 1 ? "" : "s"} and try again.`;

  const password = String(formData.get("password") ?? "");
  if (!timingSafeEqual(password, expected)) {
    failures.push(Date.now());
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return "Wrong password.";
  }

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    // Only mark the cookie https-only when the app is actually served over https (set COOKIE_SECURE=1 then).
    // The dashboard runs on plain http at home, and a secure cookie would block logging in from your phone.
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
