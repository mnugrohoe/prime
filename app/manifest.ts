import type { MetadataRoute } from "next";

// The web app manifest (F11): Prime installs as a standalone app with the white mark on teal (DS27).
// English names: the manifest is one file for every locale.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Prime",
    short_name: "Prime",
    description: "Personal Resource & Inventory Management: household money, assets and reminders in one place.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fbfb",
    theme_color: "#0b6b6e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
