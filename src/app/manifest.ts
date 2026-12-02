import type { MetadataRoute } from "next";
import { k } from "@/content/kamus";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: k.app.name,
    short_name: k.app.name,
    description: k.app.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f7f9f2",
    theme_color: "#1e5a14",
    lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
