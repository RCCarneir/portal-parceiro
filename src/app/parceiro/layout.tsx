import { BarraAbas } from "@/components/barra-abas";
import { GuardaSessao } from "@/components/guarda-sessao";

export default function LayoutPortal({ children }: { children: React.ReactNode }) {
  return (
    <GuardaSessao>
      <div className="min-h-dvh pb-24">
        {children}
        <BarraAbas />
      </div>
    </GuardaSessao>
  );
}
