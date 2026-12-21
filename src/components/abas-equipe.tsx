"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { minhasAbas, type Aba } from "@/lib/acessos";
import { Marca } from "@/components/marca";
import { cn } from "@/lib/utils";

const ITENS: { href: string; rotulo: string; aba: Aba }[] = [
  { href: "/equipe/mesa", rotulo: "Mesa", aba: "mesa" },
  { href: "/equipe/vendas", rotulo: "Vendas", aba: "vendas" },
  { href: "/equipe/funil", rotulo: "Funil", aba: "funil" },
  { href: "/equipe/minha-producao", rotulo: "Minha produção", aba: "minha_producao" },
  { href: "/equipe/comissoes", rotulo: "Comissões", aba: "comissoes" },
  { href: "/equipe/acessos", rotulo: "Acessos", aba: "acessos" },
];

/** Cabeçalho das telas do time que não são a Mesa: marca e atalhos. */
export function AbasEquipe({ area }: { area: string }) {
  const caminho = usePathname() ?? "";
  const [abas, setAbas] = useState<Set<Aba>>(new Set(["mesa", "minha_producao"]));
  useEffect(() => { minhasAbas().then(setAbas); }, []);
  return (
    <header className="sticky top-0 z-20 border-b border-borda bg-white">
      <div className="flex h-16 items-center gap-4 px-4">
        <Marca area={area} />
        <nav className="ml-auto flex gap-1 overflow-x-auto text-xs sm:text-sm">
          {ITENS.filter((i) => abas.has(i.aba) || caminho.startsWith(i.href)).map((i) => (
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
