import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Portal do Parceiro · Carrera Carneiro",
  description: "Simule e acompanhe pedidos de consignado INSS dos seus clientes.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#005b96", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
