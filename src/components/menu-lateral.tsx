"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Calculator, FileText, Home, LogOut, Users } from "lucide-react";
import { Marca } from "./marca";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const ITENS = [
  { href: "/parceiro", rotulo: "Início", Icone: Home },
  { href: "/parceiro/simular", rotulo: "Simular", Icone: Calculator },
  { href: "/parceiro/pedidos", rotulo: "Pedidos", Icone: FileText },
];

/** Menu do computador (md para cima). No celular vale a barra de abas de baixo. */
export function MenuLateral() {
  const caminho = usePathname();
  const [gestor, setGestor] = useState(false);
  useEffect(() => { api.eu().then((u) => setGestor(u.papel === "GESTOR")).catch(() => {}); }, []);
  const itens = gestor ? [...ITENS, { href: "/parceiro/equipe", rotulo: "Minha equipe", Icone: Users }] : ITENS;
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-borda bg-white md:flex">
      <div className="px-5 py-5"><Marca /></div>
      <nav className="flex-1 space-y-1 px-3">
        {itens.map(({ href, rotulo, Icone }) => {
          const ativo = href === "/parceiro" ? caminho.replace(/\/$/, "") === "/parceiro"
            : caminho.startsWith(href) || (href === "/parceiro/simular" && caminho.startsWith("/parceiro/pedido/novo"));
          return (
            <Link key={href} href={href} aria-current={ativo ? "page" : undefined}
              className={cn("flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold",
                ativo ? "bg-gelo text-marca" : "text-texto hover:bg-bloco hover:text-marca")}>
              <Icone className="h-5 w-5" /> {rotulo}
            </Link>
          );
        })}
      </nav>
      <button type="button" onClick={() => api.sair().finally(() => { window.location.href = "/entrar/"; })}
        className="m-3 flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-marca hover:bg-bloco">
        <LogOut className="h-5 w-5" /> Sair
      </button>
    </aside>
  );
}
