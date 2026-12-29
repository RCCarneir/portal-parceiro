import { ComoFazer } from "@/components/como-fazer";
import { cn } from "@/lib/utils";

type Passo = { titulo: string; texto: React.ReactNode; ajuda?: "desbloqueio" | "anuencia" };

/** Passos depois do pedido, com o desbloqueio e a anuência no Meu INSS (16/12: parceiros esquecem). */
const PASSOS: Passo[] = [
  { titulo: "Validação", texto: "Nossa equipe confere os documentos." },
  { titulo: "Proposta", texto: "O banco envia a proposta." },
  { titulo: "Assinatura", texto: "O cliente assina pelo celular." },
  { titulo: "Desbloqueio", texto: <>No aplicativo Meu INSS, o cliente faz o <strong>desbloqueio para empréstimo</strong>.</>, ajuda: "desbloqueio" },
  { titulo: "Anuência", texto: <>Ainda no Meu INSS, em &ldquo;Confirmar Empréstimo&rdquo;, o cliente dá a <strong>anuência do contrato</strong>.</>, ajuda: "anuencia" },
  { titulo: "Dinheiro na conta", texto: "O valor cai na conta do cliente." },
];

export function Numero({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-acao text-base font-bold text-white", className)}>
      {n}
    </span>
  );
}

/**
 * 21/12: no estilo da LP. "grade" = cartões numerados lado a lado (início do parceiro);
 * "lista" = linha do tempo vertical, para colunas estreitas (resultado da simulação, análise).
 */
export function PassosDepoisDoPedido({ variante = "lista", titulo = "Depois do pedido" }: { variante?: "grade" | "lista"; titulo?: string }) {
  if (variante === "grade") {
    return (
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-titulo">{titulo}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="flex gap-3 rounded-2xl border border-borda bg-white p-3.5 text-sm shadow-[0_1px_3px_rgba(0,51,84,0.06)] sm:block sm:space-y-2 sm:p-4">
              <Numero n={i + 1} className="h-8 w-8 text-sm sm:h-9 sm:w-9 sm:text-base" />
              <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
                <p className="font-bold text-titulo sm:pt-1 sm:text-base">{p.titulo}</p>
                <p>{p.texto}</p>
                {p.ajuda && <ComoFazer tema={p.ajuda} />}
              </div>
            </li>
          ))}
        </ol>
      </section>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="text-base font-bold text-titulo">{titulo}</p>
      <ol>
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="relative flex gap-3 pb-4 last:pb-0">
            {i < PASSOS.length - 1 && <span aria-hidden className="absolute bottom-0 left-[15px] top-9 w-0.5 bg-destaque-suave" />}
            <Numero n={i + 1} className="h-8 w-8 text-sm" />
            <div className="min-w-0 flex-1 space-y-1.5 pt-1">
              <p className="font-semibold text-titulo">{p.titulo}</p>
              <p>{p.texto}</p>
              {p.ajuda && <ComoFazer tema={p.ajuda} />}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
