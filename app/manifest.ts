import type { MetadataRoute } from "next";

// Lets you put the dashboard on your iPhone home screen (Safari: Share, Add to Home Screen).
// It then opens full screen like an app. Nothing is stored offline: it always shows live data from your PC.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dashboard",
    short_name: "Dashboard",
    description: "Personal dashboard",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#3B2418",
    theme_color: "#3B2418",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
