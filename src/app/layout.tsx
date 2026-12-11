import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Intranet", template: "%s · Intranet" },
  description: "Toutes les applications de l’entreprise, au même endroit.",
};

export const viewport: Viewport = {
  themeColor: "#0f8a65",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
