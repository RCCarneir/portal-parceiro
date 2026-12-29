import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meu contrato · Carrera Carneiro",
  description: "Acompanhe o seu contrato de consignado.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Meu contrato", statusBarStyle: "default" },
  icons: { apple: "/marca/apple-touch-icon.png" },
};

export default function LayoutCliente({ children }: { children: React.ReactNode }) {
  return children;
}
