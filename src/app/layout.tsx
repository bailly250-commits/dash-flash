import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://dashflash.fr"),
  title: {
    default: "Dash Flash",
    template: "%s | Dash Flash",
  },
  description: "Gestion des devis, factures et clients pour les indépendants et les entreprises.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
