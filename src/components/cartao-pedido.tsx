import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dataCurta, moeda, totaisDasLinhas } from "@/lib/formato";
import type { Pedido } from "@/lib/tipos";
import { SeloStatus } from "./selo-status";

export function CartaoPedido({ pedido }: { pedido: Pedido }) {
  return (
    <Link
      href={`/parceiro/pedidos/detalhe?p=${pedido.protocolo}`}
      className="flex items-center gap-3 rounded-xl border border-borda bg-white p-4 transition-colors hover:border-marca/40"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate font-semibold text-titulo">{pedido.cliente.nome}</p>
          <SeloStatus status={pedido.status} />
        </div>
        <p className="text-sm">
          {pedido.linhas && pedido.linhas.length > 1
            ? `${pedido.linhas.length} linhas · ${moeda(totaisDasLinhas(pedido.linhas).hoje)} hoje${totaisDasLinhas(pedido.linhas).aumento ? ` + ${moeda(totaisDasLinhas(pedido.linhas).aumento)} no reajuste` : ""}`
            : pedido.tipo === "AUMENTO"
            ? `Pré-digitação do aumento · ${moeda(pedido.oferta.valorLiberado)} em ${pedido.oferta.prazo}x`
            : pedido.tipo === "ANALISE"
            ? `Análise portabilidade/refin${pedido.oferta.valorLiberado > 0 ? ` · troco estimado ${moeda(pedido.oferta.valorLiberado)}` : ""}`
            : `${moeda(pedido.oferta.valorLiberado)} · ${pedido.oferta.prazo}x de ${moeda(pedido.oferta.parcela)}`}
        </p>
        <p className="text-xs text-texto/70">
          {pedido.protocolo} · atualizado em {dataCurta(pedido.atualizadoEm)}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-texto/50" />
    </Link>
  );
}
