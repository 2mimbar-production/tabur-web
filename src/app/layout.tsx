import type { Metadata, Viewport } from "next";
import "./globals.css";
import { k } from "@/content/kamus";

export const metadata: Metadata = {
  title: { default: k.app.name, template: `%s · ${k.app.name}` },
  description: k.app.description,
  applicationName: k.app.name,
  appleWebApp: { capable: true, title: k.app.name, statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1e5a14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
