"use client";
import Link from "next/link";
import { ChevronLeft, LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { Marca } from "./marca";

export function Cabecalho({ titulo, voltar }: { titulo?: string; voltar?: string }) {
  return (
    <header className={`sticky top-0 z-20 border-b border-borda bg-white ${voltar ? "" : "md:hidden"}`}>
      <div className="mx-auto flex h-14 max-w-lg items-center md:max-w-5xl md:px-8 gap-2 px-4">
        {voltar ? (
          <>
            <Link href={voltar} aria-label="Voltar" className="-ml-2 rounded-lg p-2 text-marca hover:bg-gelo">
              <ChevronLeft className="h-6 w-6" />
            </Link>
            <h1 className="truncate text-[17px] font-semibold text-titulo">{titulo}</h1>
          </>
        ) : (
          <>
            <Marca />
            <button
              type="button"
              onClick={() => api.sair().finally(() => { window.location.href = "/entrar/"; })}
              className="ml-auto flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-marca hover:bg-gelo"
            >
              <LogOut className="h-4 w-4" /> Sair
            </button>
          </>
        )}
      </div>
    </header>
  );
}
