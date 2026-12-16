"use client";
import { useEffect, useState } from "react";
import { Download, Info } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { SeletorCiclo } from "@/components/seletor-ciclo";
import { Card, CardTitle } from "@/components/ui/card";
import { apiComissoes, baixar, csvContratos, PERFIS, refDe, TIPOS, type MinhaProducao } from "@/lib/comissoes";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

const data = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export default function MinhaProducaoPage() {
  const [ref_, setRef] = useState(refDe());
  const [d, setD] = useState<MinhaProducao>();
  const [erro, setErro] = useState("");
  useEffect(() => {
    setErro(""); setD(undefined);
    apiComissoes.minha(ref_).then(setD).catch((e: Error) => setErro(e.message));
  }, [ref_]);

  const premiacao = d ? d.contratos.flatMap((c) => c.lancamentos).reduce((a, l) => a + l.valor, 0) : 0;
  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Minha produção" />
      <main className="mx-auto max-w-4xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SeletorCiclo ref_={ref_} mudar={setRef} />
          {d && (
            <button type="button" onClick={() => baixar(`minha-producao-${ref_}.csv`, csvContratos(d.contratos))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-borda bg-white px-3 py-2 text-sm font-semibold text-marca hover:bg-gelo">
              <Download className="h-4 w-4" /> Baixar para conferir
            </button>
          )}
        </div>
        {erro && <Card><p className="text-sm text-erro">{erro}</p></Card>}
        {!d && !erro && <p className="text-sm">Carregando…</p>}
        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Card><p className="text-xs uppercase text-texto/70">Produção no ciclo</p><p className="text-2xl font-bold text-titulo">{moeda(d.producao)}</p>
                <p className="text-xs">{d.contratos.length} contratos pagos · {PERFIS[d.perfil]}</p></Card>
              <Card><p className="text-xs uppercase text-texto/70">Premiação e % por contrato</p><p className="text-2xl font-bold text-titulo">{moeda(premiacao)}</p></Card>
              <Card className="border-marca"><p className="text-xs uppercase text-texto/70">{d.status === "FECHADO" ? "Total fechado" : "Total até agora"}</p>
                <p className="text-2xl font-bold text-marca">{moeda(d.total)}</p>
                <p className="text-xs">{d.status === "FECHADO" ? "Ciclo fechado pelo financeiro" : "Prévia: muda até o fechamento"}</p></Card>
            </div>
            {d.sobre_o_ciclo.length > 0 && (
              <Card className="space-y-2">
                <CardTitle>Sobre o ciclo</CardTitle>
                {d.sobre_o_ciclo.map((l, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 text-sm">
                    <div><b className="text-titulo">{TIPOS[l.tipo]}</b><p className="text-xs text-texto/80">{l.regra}</p></div>
                    <span className={cn("font-semibold", l.valor < 0 ? "text-erro" : "text-titulo")}>{moeda(l.valor)}</span>
                  </div>
                ))}
              </Card>
            )}
            <Card className="space-y-2">
              <CardTitle>Meus contratos</CardTitle>
              {d.contratos.length === 0 && <p className="text-sm">Nenhum contrato pago neste ciclo.</p>}
              <div className="divide-y divide-borda">
                {d.contratos.sort((a, b) => a.pago_em.localeCompare(b.pago_em)).map((c) => (
                  <div key={c.id} className="py-2 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-titulo">{c.tabela}</p>
                        <p className="text-xs text-texto/80">Pago {data(c.pago_em)} · {c.prazo}x · {moeda(c.valor)}{c.canal !== "TIME" ? " · portal" : ""}
                          {c.comissao_recebida === false && " · comissão do banco ainda não recebida"}</p>
                      </div>
                      <span className="whitespace-nowrap font-semibold text-titulo">{moeda(c.lancamentos.reduce((a, l) => a + l.valor, 0))}</span>
                    </div>
                    {c.lancamentos.length > 0 ? c.lancamentos.map((l, i) => (
                      <p key={i} className="mt-0.5 text-xs text-texto/80">{TIPOS[l.tipo]}: {moeda(l.valor)} · {l.regra}</p>
                    )) : <p className="mt-0.5 text-xs text-texto/60">Sem premiação nesta tabela (conta na produção).</p>}
                  </div>
                ))}
              </div>
            </Card>
            <p className="flex items-start gap-1.5 text-xs text-texto/70"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Ciclo de 26 a 25, pela data em que o cliente recebeu. Estorno de comissão desconta no ciclo seguinte.</p>
          </>
        )}
      </main>
    </div>
  );
}
