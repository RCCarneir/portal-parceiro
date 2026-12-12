import { useState } from "react";
import { ArrowRightLeft, ChevronDown, FileText, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { AnaliseMotor } from "@/lib/tipos";

/** Benefícios que o motor analisou. Ele usa o de maior margem como referência; o parceiro só confere. */
export function BeneficiosAnalisados({ analise }: { analise?: AnaliseMotor }) {
  const bs = analise?.beneficios ?? [];
  if (bs.length < 2) return null;
  return (
    <div className="rounded-xl bg-bloco p-3 text-sm">
      <p className="mb-1 font-semibold text-titulo">O cliente tem {bs.length} benefícios. O motor analisou os dois:</p>
      <ul className="space-y-0.5">
        {bs.map((b, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{b.especie}{b.papel === "REF" ? " (referência)" : ""}</span>
            <span className="tabular-nums">margem {moeda(b.margem)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Sem empréstimo novo: mostra o caminho que o motor indicou em vez de encerrar. */
/** Endividado sem oferta hoje: em vez de encerrar, oferece a pré-digitação do aumento do reajuste. */
function AumentoPreDigitacao({ analise, onAumento }: { analise?: AnaliseMotor; onAumento?: () => void }) {
  const mc = analise?.margemComplementar;
  if (!mc || !onAumento) return null;
  return (
    <Card className="space-y-3 border-sucesso/40 bg-sucesso-suave">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-bold text-titulo"><TrendingUp className="h-5 w-5 text-sucesso" /> Oportunidade de aumento</p>
          <p className="text-sm">Com o reajuste de {mc.ano ?? "janeiro"} a margem do cliente cresce. Dá para deixar o pedido pré-digitado agora e ele sai quando o reajuste entrar.</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-titulo">{moeda(mc.valor)}</p>
          <p className="text-xs">{mc.prazo}x de {moeda(mc.parcela)}{mc.banco ? ` · ${mc.banco}` : ""}</p>
        </div>
      </div>
      <Button className="w-full sm:w-auto" onClick={onAumento}>Fazer pré-digitação do aumento</Button>
    </Card>
  );
}

export function SemEmprestimoNovo({ analise, onAnalise, onAumento }: { analise?: AnaliseMotor; onAnalise: () => void; onAumento?: () => void }) {
  const caminho = analise?.caminho ?? "SEM_OPCAO";
  if (caminho === "PORTABILIDADE" || caminho === "EXTRATO") {
    const troco = analise?.trocoPortabilidade;
    return (
      <div className="grid gap-4 md:grid-cols-[1fr_320px] md:gap-6">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-marca" />
            <p className="font-bold text-titulo">
              {troco ? `Portabilidade com troco de até ${moeda(troco)}` : "Cliente com contratos ativos: análise pelo extrato"}
            </p>
          </div>
          <p className="text-sm">
            Não há margem para empréstimo novo agora, mas o cliente tem contratos que podem ser trazidos.
            Com o extrato do INSS, a mesa analisa <strong>portabilidade</strong> e <strong>refinanciamento</strong> e confirma o valor.
          </p>
          {troco && analise?.bancoPortabilidade && (
            <p className="text-xs text-texto/80">Estimativa da consulta, banco {analise.bancoPortabilidade}. O valor final sai da análise do extrato.</p>
          )}
          <BeneficiosAnalisados analise={analise} />
        </Card>
        <Card className="space-y-3 md:self-start">
          <p className="font-semibold text-titulo">Próximo passo</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Gere com o cliente o extrato de empréstimos no Meu INSS (de hoje).</li>
            <li>Envie aqui. O motor lê e refaz a análise.</li>
            <li>A mesa confirma a portabilidade ou o refin e você acompanha em Pedidos.</li>
          </ol>
          <Button className="w-full" onClick={onAnalise}><FileText className="h-4 w-4" /> Enviar extrato para análise</Button>
        </Card>
        <div className="md:col-span-2"><AumentoPreDigitacao analise={analise} onAumento={onAumento} /></div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <p className="font-bold text-titulo">Sem empréstimo novo para este cliente hoje</p>
        <p className="text-sm">{analise?.motivo || "A consulta não encontrou margem para um contrato novo nem portabilidade agora."}</p>
        <BeneficiosAnalisados analise={analise} />
      </Card>
      <AumentoPreDigitacao analise={analise} onAumento={onAumento} />
    </div>
  );
}

/** Portabilidade por benefício: os contratos de cada benefício, com escolha por contrato. Refin e reajuste embaixo. */
export function PortabilidadeERefin({ analise, marcados, alternar, marcarVarios, aumento }: {
  analise?: AnaliseMotor; marcados: Set<string>; alternar: (id: string) => void;
  /** marca ou desmarca todos os contratos de um benefício de uma vez */
  marcarVarios?: (ids: string[], on: boolean) => void;
  /** pré-digitação do aumento junto com o pedido de hoje (opcional, desmarcada) */
  aumento?: { marcado: boolean; alternar: () => void };
}) {
  const p = analise?.portabilidade;
  const mc = analise?.margemComplementar;
  const bens = analise?.beneficios ?? [];
  const grupos = p ? [...new Set(p.contratos.map((c) => c.beneficio ?? ""))].map((chave) => ({
    chave, beneficio: bens.find((b) => b.chave === chave), contratos: p.contratos.filter((c) => (c.beneficio ?? "") === chave),
  })) : [];
  // PORTA-RECOLHIDA (12/12, Carrera): um card só; cada benefício mostra o troco e abre os contratos na seta.
  // Com um benefício só, os contratos já vêm abertos.
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set(grupos.length === 1 ? [grupos[0].chave] : []));
  const abrir = (k: string) => setAbertos((m) => { const n = new Set(m); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const trocoTotal = p ? p.contratos.filter((c) => marcados.has(c.id)).reduce((t, c) => t + c.troco, 0) : 0;
  return (
    <>
      {p && grupos.length > 0 && (
        <Card className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borda px-4 py-3 md:flex-nowrap">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-bold text-titulo"><ArrowRightLeft className="h-5 w-5 text-marca" /> Portabilidade</p>
              <p className="text-sm">
                {grupos.length > 1 ? "Troco por benefício. Na seta, os contratos de cada um." : "Marque os contratos que o cliente quer trazer."}
                {` Banco da proposta: ${p.banco ?? "a definir"}.`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs">Troco dos marcados</p>
              <p className="text-xl font-bold text-titulo">{moeda(trocoTotal)}</p>
            </div>
          </div>
          {grupos.map((g) => {
            const marc = g.contratos.filter((c) => marcados.has(c.id));
            const troco = marc.reduce((t, c) => t + c.troco, 0);
            const todos = marc.length === g.contratos.length;
            const aberto = abertos.has(g.chave);
            const ids = g.contratos.map((c) => c.id);
            const marcarTodos = () => (marcarVarios ? marcarVarios(ids, !todos) : ids.forEach((i) => (marcados.has(i) === todos) && alternar(i)));
            return (
              <div key={g.chave || "x"} className="border-b border-borda last:border-0">
                <div onClick={() => abrir(g.chave)} className={cn("flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-gelo", marc.length ? "bg-marca/5" : "text-texto/60")}>
                  <input type="checkbox" aria-label="Incluir todos os contratos deste benefício" className="h-5 w-5 shrink-0 accent-marca"
                    checked={marc.length > 0} ref={(el) => { if (el) el.indeterminate = marc.length > 0 && !todos; }}
                    onChange={marcarTodos} onClick={(e) => e.stopPropagation()} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-titulo">{g.beneficio ? `${g.beneficio.especie}${g.beneficio.nbFinal ? ` · final ${g.beneficio.nbFinal}` : ""}` : "Contratos"}</p>
                    <p className="text-xs">{marc.length} de {g.contratos.length} contrato{g.contratos.length > 1 ? "s" : ""} marcado{g.contratos.length > 1 ? "s" : ""}</p>
                  </div>
                  <span className="text-base font-bold tabular-nums text-titulo">{moeda(troco)}</span>
                  <button type="button" aria-expanded={aberto} aria-label={aberto ? "Fechar contratos" : "Ver contratos"}
                    onClick={(e) => { e.stopPropagation(); abrir(g.chave); }}
                    className="rounded-lg p-1 text-marca hover:bg-white">
                    <ChevronDown className={cn("h-5 w-5 transition-transform", aberto && "rotate-180")} />
                  </button>
                </div>
                {aberto && (
                  <div className="overflow-x-auto border-t border-borda px-1">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide">
                        <tr className="border-b border-borda">
                          <th className="w-10 px-3 py-2" />
                          <th className="px-3 py-2">Banco atual</th>
                          <th className="px-3 py-2">Parcela hoje</th>
                          <th className="px-3 py-2">Pagas / abertas</th>
                          <th className="px-3 py-2">Saldo</th>
                          <th className="px-3 py-2">Novo prazo</th>
                          <th className="px-3 py-2 text-right">Troco</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.contratos.map((c) => {
                          const on = marcados.has(c.id);
                          return (
                            <tr key={c.id} onClick={() => alternar(c.id)} className={cn("cursor-pointer border-b border-borda last:border-0", on ? "bg-marca/5" : "text-texto/60 hover:bg-gelo")}>
                              <td className="px-3 py-2">
                                <input type="checkbox" aria-label="Incluir contrato" className="h-5 w-5 accent-marca" checked={on} onChange={() => alternar(c.id)} onClick={(e) => e.stopPropagation()} />
                              </td>
                              <td className="whitespace-nowrap px-3 py-2">{c.bancoAtual ?? "-"}</td>
                              <td className="px-3 py-2">{c.parcelaAtual ? moeda(c.parcelaAtual) : "-"}</td>
                              <td className="px-3 py-2">{c.parcelasPagas} / {c.parcelasEmAberto}</td>
                              <td className="px-3 py-2">{moeda(c.saldo)}</td>
                              <td className="px-3 py-2">{c.novoPrazo ? `${c.novoPrazo}x` : "-"}</td>
                              <td className="px-3 py-2 text-right font-semibold text-titulo">{moeda(c.troco)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
          <p className="border-t border-borda px-4 py-3 text-xs text-texto/80">Valores da consulta; o extrato de cada benefício confirma saldo e parcela.</p>
        </Card>
      )}
      {mc && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-sucesso/40 bg-sucesso-suave">
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-bold text-titulo"><TrendingUp className="h-5 w-5 text-sucesso" /> Oportunidade de aumento</p>
            <p className="text-sm">
              Com o reajuste de {mc.ano ?? "janeiro"} a margem cresce. Vale a partir do reajuste.
            </p>
            {aumento && (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-titulo">
                <input type="checkbox" className="h-5 w-5 accent-marca" checked={aumento.marcado} onChange={aumento.alternar} />
                Incluir a pré-digitação do aumento neste pedido
              </label>
            )}
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-titulo">+ {moeda(mc.valor)}</p>
            <p className="text-xs">{mc.prazo}x de {moeda(mc.parcela)}{mc.banco ? ` · ${mc.banco}` : ""}</p>
          </div>
        </Card>
      )}
      {analise?.refin?.reducaoParcela ? (
        <Card className="space-y-1">
          <p className="font-bold text-titulo">Refinanciamento</p>
          <p className="text-sm">
            O motor vê redução de parcela de {moeda(analise.refin.reducaoParcela)}{analise.refin.banco ? ` (${analise.refin.banco})` : ""}. A mesa confirma com o extrato.
          </p>
        </Card>
      ) : null}
    </>
  );
}
