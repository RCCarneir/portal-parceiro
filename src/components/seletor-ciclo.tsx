"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { nomeCiclo, refAnterior, refDe } from "@/lib/comissoes";

/** Seletor de ciclo (26 a 25): volta e avança um mês. */
export function SeletorCiclo({ ref_, mudar }: { ref_: string; mudar: (r: string) => void }) {
  const atual = refDe();
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Ciclo anterior" onClick={() => mudar(refAnterior(ref_))} className="rounded-lg p-1.5 hover:bg-gelo"><ChevronLeft className="h-5 w-5" /></button>
      <span className="min-w-40 text-center text-sm font-semibold text-titulo">Ciclo {nomeCiclo(ref_)}</span>
      <button type="button" aria-label="Próximo ciclo" disabled={ref_ >= atual} onClick={() => mudar(refAnterior(ref_, -1))}
        className="rounded-lg p-1.5 hover:bg-gelo disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
    </div>
  );
}

