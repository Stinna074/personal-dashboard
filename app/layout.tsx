import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Personal assistant dashboard",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Dark mode is the default. The choice is saved in a cookie by the theme toggle.
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  return (
    <html lang="en-GB" className={theme === "dark" ? "dark" : ""}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
