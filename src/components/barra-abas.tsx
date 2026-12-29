"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Calculator, FileText, Home, Users } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const ABAS = [
  { href: "/parceiro", rotulo: "Início", Icone: Home },
  { href: "/parceiro/simular", rotulo: "Simular", Icone: Calculator },
  { href: "/parceiro/pedidos", rotulo: "Pedidos", Icone: FileText },
];

export function BarraAbas() {
  const caminho = usePathname();
  const [gestor, setGestor] = useState(false);
  useEffect(() => { api.eu().then((u) => setGestor(u.papel === "GESTOR")).catch(() => {}); }, []);
  const abas = gestor ? [...ABAS, { href: "/parceiro/equipe", rotulo: "Equipe", Icone: Users }] : ABAS;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 md:hidden border-t border-borda bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className={cn("mx-auto grid max-w-lg", abas.length > 3 ? "grid-cols-4" : "grid-cols-3")}>
        {abas.map(({ href, rotulo, Icone }) => {
          const ativa = href === "/parceiro" ? caminho.replace(/\/$/, "") === "/parceiro" : caminho.startsWith(href) || (href === "/parceiro/simular" && caminho.startsWith("/parceiro/pedido/novo"));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativa ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold",
                  ativa ? "text-marca" : "text-texto/70 hover:text-marca",
                )}
              >
                <Icone className="h-6 w-6" strokeWidth={ativa ? 2.4 : 1.8} />
                {rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
