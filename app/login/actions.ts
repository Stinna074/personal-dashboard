"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, createSessionToken, timingSafeEqual } from "@/lib/auth";

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return "APP_PASSWORD is not set in .env.local. See the README.";

  const password = String(formData.get("password") ?? "");
  if (!timingSafeEqual(password, expected)) {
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
