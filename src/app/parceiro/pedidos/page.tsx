"use client";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { CartaoPedido } from "@/components/cartao-pedido";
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
    return (lista ?? []).filter(f).filter((p) => !q || p.cliente.nome.toLowerCase().includes(q) || p.protocolo.toLowerCase().includes(q));
  }, [lista, filtro, busca]);

  return (
    <>
      <Cabecalho titulo="Pedidos" />
      <main className="mx-auto max-w-lg space-y-3 px-4 py-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-texto/60" />
          <input
            aria-label="Buscar por nome ou número do pedido"
            placeholder="Buscar por nome ou número"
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
          <ul className="space-y-2">{visiveis.map((p) => <li key={p.protocolo}><CartaoPedido pedido={p} /></li>)}</ul>
        )}
      </main>
    </>
  );
}
