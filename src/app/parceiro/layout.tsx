import { BarraAbas } from "@/components/barra-abas";

export default function LayoutPortal({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-24">
      {children}
      <BarraAbas />
    </div>
  );
}
