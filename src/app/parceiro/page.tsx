"use client";
import { PassosDepoisDoPedido } from "@/components/passos-depois";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Calculator } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { CartaoPedido } from "@/components/cartao-pedido";
import { Card } from "@/components/ui/card";
import { estilosBotao } from "@/components/ui/button";
import { api } from "@/lib/api";
import { moeda } from "@/lib/formato";
import { STATUS } from "@/lib/status";
import type { Painel, Usuario } from "@/lib/tipos";

export default function Inicio() {
  const [painel, setPainel] = useState<Painel>();
  const [eu, setEu] = useState<Usuario>();
  useEffect(() => {
    api.painel().then(setPainel).catch(() => {});
    api.eu().then(setEu).catch(() => {});
  }, []);

  return (
    <>
      <Cabecalho />
      <main className="mx-auto max-w-lg space-y-5 px-4 py-5 md:max-w-5xl md:px-8 md:py-8">
        <section>
          <p className="text-sm">Olá,</p>
          <h1 className="text-2xl font-bold text-titulo">{eu?.organizacao ?? "\u00a0"}</h1>
        </section>

        <Link href="/parceiro/simular" className={estilosBotao("acao", "w-full")}>
          <Calculator className="h-5 w-5" /> Nova simulação
        </Link>

        <section aria-label="Resumo do mês" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Pedidos no mês", painel?.mes.pedidos],
            ["Em andamento", painel?.mes.emAndamento],
            ["Pagos", painel?.mes.pagos],
            ["Valor pago", painel ? moeda(painel.mes.valorPago) : undefined],
          ].map(([rotulo, valor]) => (
            <Card key={rotulo as string} className="p-3.5">
              <p className="text-xs font-medium">{rotulo}</p>
              <p className="mt-1 text-xl font-bold text-titulo">{valor ?? "—"}</p>
            </Card>
          ))}
        </section>

        {!!painel?.pendencias.length && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-titulo">
              <span className="rounded-full bg-destaque-suave p-1.5 text-destaque"><AlertCircle className="h-4 w-4" /></span>
              Precisam de você ou do cliente
            </h2>
            <ul className="space-y-2">
              {painel.pendencias.map((p) => (
                <li key={p.protocolo}>
                  <Link href={`/parceiro/pedidos/detalhe?p=${p.protocolo}`} className="block rounded-xl border border-borda bg-white p-3.5 hover:border-marca/40">
                    <p className="font-semibold text-titulo">{p.cliente.nome}</p>
                    <p className="text-sm">{STATUS[p.status].falta}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <PassosDepoisDoPedido variante="grade" />

        <section className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-titulo">Últimos pedidos</h2>
            <Link href="/parceiro/pedidos" className="text-sm font-semibold text-marca hover:underline">Ver todos</Link>
          </div>
          <ul className="space-y-2">
            {painel?.ultimos.map((p) => <li key={p.protocolo}><CartaoPedido pedido={p} /></li>)}
          </ul>
        </section>
      </main>
    </>
  );
}
