import type { LucideIcon } from "lucide-react";
import { Marca } from "@/components/marca";
import { cn } from "@/lib/utils";

export type ItemMoldura = { icone: LucideIcon; titulo: string; texto: string };

/**
 * Telas públicas do parceiro (entrar, cadastro). 21/12: no desktop vira duas colunas,
 * marca e benefícios fixos à esquerda e o formulário num cartão centralizado à direita.
 * No celular continua a faixa azul em cima com o cartão por cima dela.
 */
export function MolduraPublica({
  area, titulo, texto, itens = [], largura = "estreita", children, rodape,
}: {
  area?: string;
  titulo: string;
  texto?: string;
  itens?: ItemMoldura[];
  largura?: "estreita" | "larga";
  children: React.ReactNode;
  rodape?: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="gradiente-tecnologico px-6 pb-16 pt-12 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-20">
        <div className={cn("mx-auto lg:mx-0 lg:max-w-none", largura === "larga" ? "max-w-xl" : "max-w-sm")}>
          <Marca claro area={area} />
        </div>
        <div className={cn("mx-auto lg:mx-0 lg:max-w-lg", largura === "larga" ? "max-w-xl" : "max-w-sm")}>
          <p className="mt-6 text-2xl font-bold leading-snug text-white lg:mt-0 lg:text-4xl lg:leading-tight">{titulo}</p>
          {texto && <p className="mt-3 text-white/85 lg:mt-4 lg:text-lg">{texto}</p>}
          {itens.length > 0 && (
            <ul className="mt-10 hidden space-y-6 lg:block">
              {itens.map(({ icone: Icone, titulo: t, texto: x }) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                    <Icone className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-semibold text-white">{t}</span>
                    <span className="block text-sm text-white/80">{x}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="hidden text-xs text-white/70 lg:block">Carrera Carneiro · Portal do parceiro</p>
      </aside>
      <div className="lg:flex lg:min-h-dvh lg:flex-col lg:items-center lg:justify-center lg:px-10 lg:py-12">
        <div className={cn("mx-auto -mt-8 w-full px-4 pb-10 lg:mt-0 lg:px-0 lg:pb-0", largura === "larga" ? "max-w-xl lg:max-w-2xl" : "max-w-sm lg:max-w-md")}>
          <div className="rounded-2xl border border-borda bg-white p-5 shadow-sm lg:p-8 lg:shadow-[0_8px_30px_rgba(0,51,84,0.08)]">
            {children}
          </div>
          {rodape}
        </div>
      </div>
    </main>
  );
}
