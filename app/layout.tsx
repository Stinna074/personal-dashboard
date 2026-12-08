import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Personal assistant dashboard",
  applicationName: "Dashboard",
  // Home screen app on the iPhone: full screen, with the espresso colour behind the status bar.
  appleWebApp: { capable: true, title: "Dashboard", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3B2418",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Dark mode is the default. The choice is saved in a cookie by the theme toggle.
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  return (
    <html lang="nl-NL" className={theme === "dark" ? "dark" : ""}>
      <body className="min-h-dvh pb-[env(safe-area-inset-bottom)] font-sans antialiased">{children}</body>
    </html>
  );
}
