import { BarraAbas } from "@/components/barra-abas";
import { GuardaSessao } from "@/components/guarda-sessao";
import { MenuLateral } from "@/components/menu-lateral";

export default function LayoutPortal({ children }: { children: React.ReactNode }) {
  return (
    <GuardaSessao>
      <MenuLateral />
      <div className="min-h-dvh pb-24 md:pb-8 md:pl-60">
        {children}
        <BarraAbas />
      </div>
    </GuardaSessao>
  );
}
