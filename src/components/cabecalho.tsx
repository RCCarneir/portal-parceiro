import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Marca } from "./marca";

export function Cabecalho({ titulo, voltar }: { titulo?: string; voltar?: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-borda bg-white">
      <div className="mx-auto flex h-14 max-w-lg items-center gap-2 px-4">
        {voltar ? (
          <>
            <Link href={voltar} aria-label="Voltar" className="-ml-2 rounded-lg p-2 text-marca hover:bg-gelo">
              <ChevronLeft className="h-6 w-6" />
            </Link>
            <h1 className="truncate text-[17px] font-semibold text-titulo">{titulo}</h1>
          </>
        ) : (
          <Marca />
        )}
      </div>
    </header>
  );
}
