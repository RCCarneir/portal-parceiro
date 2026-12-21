"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiComissoes } from "@/lib/comissoes";
import { Marca } from "@/components/marca";
import { cn } from "@/lib/utils";

const ITENS = [
  { href: "/equipe/mesa", rotulo: "Mesa" },
  { href: "/equipe/minha-mesa", rotulo: "Vendas" },
  { href: "/equipe/vendas", rotulo: "Gestão de vendas" },
  { href: "/equipe/funil", rotulo: "Funil" },
  { href: "/equipe/minha-producao", rotulo: "Minha produção" },
  { href: "/equipe/comissoes", rotulo: "Comissões" },
  { href: "/equipe/acessos", rotulo: "Acessos" },
];
const SO_GESTAO = ["/equipe/funil", "/equipe/comissoes", "/equipe/acessos"];

/** Cabeçalho das telas do time que não são a Mesa: marca e atalhos. */
export function AbasEquipe({ area }: { area: string }) {
  const caminho = usePathname() ?? "";
  const [gestao, setGestao] = useState(true);
  useEffect(() => { apiComissoes.eu().then((e) => setGestao(e.pode_fechar)).catch(() => setGestao(false)); }, []);
  return (
    <header className="sticky top-0 z-20 border-b border-borda bg-white">
      <div className="flex h-16 items-center gap-4 px-4">
        <Marca area={area} />
        <nav className="ml-auto flex gap-1 overflow-x-auto text-xs sm:text-sm">
          {ITENS.filter((i) => gestao || !SO_GESTAO.includes(i.href)).map((i) => (
            <Link key={i.href} href={i.href} aria-current={caminho.startsWith(i.href) ? "page" : undefined}
              className={cn("whitespace-nowrap rounded-lg px-2 py-2 font-semibold sm:px-3", caminho.startsWith(i.href) ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
              {i.rotulo}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
