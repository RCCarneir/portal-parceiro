"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { CartaoPedido } from "@/components/cartao-pedido";
import { SeloStatus } from "@/components/selo-status";
import { dataCurta, mascaraCpf, moeda, soDigitos, totaisDasLinhas } from "@/lib/formato";
import { api } from "@/lib/api";
import { EM_ANDAMENTO, PEDE_ACAO } from "@/lib/status";
import type { Pedido } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const FILTROS = [
  { id: "todos", rotulo: "Todos", f: () => true },
  { id: "acao", rotulo: "Pedem ação", f: (p: Pedido) => PEDE_ACAO.includes(p.status) },
  { id: "andamento", rotulo: "Em andamento", f: (p: Pedido) => EM_ANDAMENTO.includes(p.status) },
  { id: "pagos", rotulo: "Pagos", f: (p: Pedido) => p.status === "PAGA" },
  { id: "nao", rotulo: "Não aprovados", f: (p: Pedido) => p.status === "NAO_APROVADO" },
];

export default function Pedidos() {
  const [lista, setLista] = useState<Pedido[]>();
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  useEffect(() => { api.pedidos().then(setLista); }, []);

  const visiveis = useMemo(() => {
    const f = FILTROS.find((x) => x.id === filtro)!.f;
    const q = busca.trim().toLowerCase();
    const qd = soDigitos(q);
    return (lista ?? []).filter(f).filter((p) => !q || p.cliente.nome.toLowerCase().includes(q) || p.protocolo.toLowerCase().includes(q)
      || (qd.length >= 3 && p.cliente.cpf.includes(qd)));
  }, [lista, filtro, busca]);

  return (
    <>
      <Cabecalho titulo="Pedidos" />
      <h1 className="mx-auto hidden max-w-5xl px-8 pt-8 text-2xl font-bold text-titulo md:block">Pedidos</h1>
      <main className="mx-auto max-w-lg space-y-3 px-4 py-4 md:max-w-5xl md:px-8 md:pt-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-texto/60" />
          <input
            aria-label="Buscar por nome, CPF ou número do pedido"
            placeholder="Buscar por nome, CPF ou número"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="h-12 w-full rounded-xl border border-borda bg-white pl-11 pr-4 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20"
          />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
          {FILTROS.map((x) => (
            <button key={x.id} role="tab" aria-selected={filtro === x.id} onClick={() => setFiltro(x.id)}
              className={cn("h-9 shrink-0 rounded-full border px-4 text-sm font-semibold",
                filtro === x.id ? "border-marca bg-marca text-white" : "border-borda bg-white text-texto hover:border-marca/40")}>
              {x.rotulo}
            </button>
          ))}
        </div>
        {lista === undefined ? (
          <p className="py-10 text-center text-sm">Carregando…</p>
        ) : visiveis.length === 0 ? (
          <p className="py-10 text-center text-sm">Nenhum pedido aqui.</p>
        ) : (
          <>
            <ul className="space-y-2 md:hidden">{visiveis.map((p) => <li key={p.protocolo}><CartaoPedido pedido={p} /></li>)}</ul>
            <div className="hidden overflow-hidden rounded-xl border border-borda bg-white md:block">
              <table className="w-full text-sm">
                <thead className="bg-bloco text-left text-xs font-semibold uppercase tracking-wide text-texto/80">
                  <tr>
                    <th className="px-4 py-3">Cliente</th><th className="px-4 py-3">CPF</th><th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-4 py-3">Parcelas</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Atualizado</th><th className="px-4 py-3">Pedido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {visiveis.map((p) => (
                    <tr key={p.protocolo} className="hover:bg-gelo/60">
                      <td className="px-4 py-3 font-semibold text-titulo">
                        <Link href={`/parceiro/pedidos/detalhe?p=${p.protocolo}`} className="hover:underline">{p.cliente.nome}</Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">{mascaraCpf(p.cliente.cpf)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{p.linhas?.length ? moeda(totaisDasLinhas(p.linhas).hoje || totaisDasLinhas(p.linhas).aumento) : p.tipo === "ANALISE" && !p.oferta.valorLiberado ? "—" : moeda(p.oferta.valorLiberado)}</td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">{p.linhas && p.linhas.length > 1 ? `${p.linhas.length} linhas: ${[...new Set(p.linhas.map((l) => ({ NOVO: "novo", PORTABILIDADE: "portabilidade", AUMENTO: "aumento" })[l.tipo]))].join(" + ")}` : p.tipo === "ANALISE" ? "Análise porta/refin" : p.tipo === "AUMENTO" ? `Aumento (pré) ${p.oferta.prazo}x` : `${p.oferta.prazo}x ${moeda(p.oferta.parcela)}`}</td>
                      <td className="px-4 py-3"><SeloStatus status={p.status} /></td>
                      <td className="whitespace-nowrap px-4 py-3">{dataCurta(p.atualizadoEm)}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Link href={`/parceiro/pedidos/detalhe?p=${p.protocolo}`} className="font-semibold text-marca hover:underline">{p.protocolo}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
