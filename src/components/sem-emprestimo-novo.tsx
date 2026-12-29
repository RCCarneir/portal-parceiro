import { useState } from "react";
import { ArrowRightLeft, ChevronDown, FileText, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { aumentosDe, type AnaliseMotor } from "@/lib/tipos";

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
/** Lista do aumento por benefício (30/12, Carrera): um pedido por benefício, cada um com a sua marcação. */
function ListaAumentos({ analise, marcados, alternar }: { analise?: AnaliseMotor; marcados?: Set<string>; alternar?: (chave: string) => void }) {
  const aus = aumentosDe(analise);
  if (aus.length < 2) return null;
  return (
    <ul className="space-y-1 rounded-lg bg-white/70 p-2 text-sm">
      {aus.map((x) => (
        <li key={x.chave} className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2">
            {alternar && <input type="checkbox" className="h-4 w-4 accent-marca" checked={!!marcados?.has(x.chave)} onChange={() => alternar(x.chave)} />}
            <span><b className="text-titulo">{x.especie || x.chave}</b>{x.nbFinal ? ` · final ${x.nbFinal}` : ""}
              <span className="block text-xs">{x.aumento.prazo}x de {moeda(x.aumento.parcela)}{x.aumento.banco ? ` · ${x.aumento.banco}` : ""}{x.aumento.recebeEm ? ` · recebe a partir de ${x.aumento.recebeEm}` : ""}</span></span>
          </label>
          <span className="font-semibold tabular-nums text-titulo">{moeda(x.aumento.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

function AumentoPreDigitacao({ analise, onAumento }: { analise?: AnaliseMotor; onAumento?: (chaves: string[]) => void }) {
  const mc = analise?.margemComplementar;
  const aus = aumentosDe(analise);
  const [marc, setMarc] = useState(() => new Set(aus.map((x) => x.chave)));
  if (!mc || !onAumento) return null;
  const sel = aus.filter((x) => marc.has(x.chave));
  const total = aus.length > 1 ? sel.reduce((t, x) => t + x.aumento.valor, 0) : mc.valor;
  return (
    <Card className="space-y-3 border-sucesso/40 bg-sucesso-suave">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-bold text-titulo"><TrendingUp className="h-5 w-5 text-sucesso" /> Oportunidade de aumento</p>
          <p className="text-sm">Com o reajuste de {mc.ano ?? "janeiro"} a margem do cliente cresce. Dá para deixar o pedido pré-digitado agora e ele sai quando o reajuste entrar.</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-titulo">{moeda(total)}</p>
          {aus.length > 1 ? <p className="text-xs">{aus.length} benefícios · um pedido por benefício</p>
            : <p className="text-xs">{mc.prazo}x de {moeda(mc.parcela)}{mc.banco ? ` · ${mc.banco}` : ""}</p>}
        </div>
      </div>
      <ListaAumentos analise={analise} marcados={marc} alternar={(c) => setMarc((m) => { const n = new Set(m); if (n.has(c)) n.delete(c); else n.add(c); return n; })} />
      <Button className="w-full sm:w-auto" disabled={aus.length > 1 && !sel.length} onClick={() => onAumento(sel.map((x) => x.chave))}>Fazer pré-digitação do aumento</Button>
    </Card>
  );
}

export function SemEmprestimoNovo({ analise, onAnalise, onAumento }: { analise?: AnaliseMotor; onAnalise: () => void; onAumento?: (chaves: string[]) => void }) {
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
type ContratoPort = NonNullable<AnaliseMotor["portabilidade"]>["contratos"][number];

/**
 * Portabilidade recolhível (Minha mesa, 21/12): um quadro só, uma linha por benefício com a soma do troco
 * e a seta para abrir os contratos. Pensado para o cliente com muitos contratos (já vimos 7 num benefício).
 */
function PortabilidadeRecolhivel({ banco, grupos, marcados, alternar }: {
  banco?: string | null; marcados: Set<string>; alternar: (id: string) => void;
  grupos: { chave: string; beneficio?: { especie: string; nbFinal?: string | null }; contratos: ContratoPort[] }[];
}) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const total = grupos.flatMap((g) => g.contratos).filter((c) => marcados.has(c.id)).reduce((t, c) => t + c.troco, 0);
  const abrir = (k: string) => setAbertos((a) => { const n = new Set(a); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borda px-4 py-3">
        <div>
          <p className="flex items-center gap-2 font-bold text-titulo"><ArrowRightLeft className="h-5 w-5 text-marca" /> Portabilidade</p>
          <p className="text-sm">Troco por benefício. Na seta, os contratos de cada um. Banco da proposta: {banco ?? "o da proposta"}.</p>
        </div>
        <div className="text-right">
          <p className="text-xs">Troco dos marcados</p>
          <p className="text-xl font-bold text-titulo">{moeda(total)}</p>
        </div>
      </div>
      {grupos.map((g) => {
        const k = g.chave || "x";
        const on = g.contratos.filter((c) => marcados.has(c.id));
        const todos = on.length === g.contratos.length;
        const aberto = abertos.has(k);
        // marcar o benefício marca todos os contratos dele; desmarcar tira todos
        const alternarTodos = () => g.contratos.filter((c) => (todos ? marcados.has(c.id) : !marcados.has(c.id))).forEach((c) => alternar(c.id));
        return (
          <div key={k} className="border-b border-borda last:border-0">
            <div className={cn("flex items-center gap-3 px-4 py-3", on.length ? "bg-gelo" : "bg-white")}>
              <input type="checkbox" aria-label="Incluir todos os contratos do benefício" className="h-5 w-5 accent-marca" checked={on.length > 0}
                ref={(el) => { if (el) el.indeterminate = on.length > 0 && !todos; }} onChange={alternarTodos} />
              <button type="button" onClick={() => abrir(k)} aria-expanded={aberto} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="block font-bold text-titulo">{g.beneficio ? `${g.beneficio.especie}${g.beneficio.nbFinal ? ` · final ${g.beneficio.nbFinal}` : ""}` : "Contratos"}</span>
                  <span className="block text-xs">{on.length} de {g.contratos.length} contrato{g.contratos.length > 1 ? "s" : ""} marcado{g.contratos.length > 1 ? "s" : ""}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-lg font-bold tabular-nums text-titulo">{moeda(on.reduce((t, c) => t + c.troco, 0))}</span>
                  <ChevronDown className={cn("h-5 w-5 text-marca transition-transform", aberto && "rotate-180")} />
                </span>
              </button>
            </div>
            {aberto && <TabelaContratos contratos={g.contratos} marcados={marcados} alternar={alternar} />}
          </div>
        );
      })}
      <p className="border-t border-borda px-4 py-3 text-xs text-texto/80">Valores da consulta; o extrato de cada benefício confirma saldo e parcela.</p>
    </Card>
  );
}

function TabelaContratos({ contratos, marcados, alternar }: { contratos: ContratoPort[]; marcados: Set<string>; alternar: (id: string) => void }) {
  return (
    <div className="overflow-x-auto px-1">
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
          {contratos.map((c) => {
            const on = marcados.has(c.id);
            return (
              <tr key={c.id} onClick={() => alternar(c.id)} className={cn("cursor-pointer border-b border-borda last:border-0", on ? "bg-marca/5" : "text-texto/60 hover:bg-gelo")}>
                <td className="px-3 py-2">
                  <input type="checkbox" aria-label="Incluir contrato" className="h-5 w-5 accent-marca" checked={on} onChange={() => alternar(c.id)} onClick={(e) => e.stopPropagation()} />
                </td>
                <td className="px-3 py-2">{c.bancoAtual ?? "-"}</td>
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
  );
}

export function PortabilidadeERefin({ analise, marcados, alternar, aumento, recolhivel }: {
  analise?: AnaliseMotor; marcados: Set<string>; alternar: (id: string) => void;
  /** Minha mesa: um quadro com uma linha por benefício e a seta para abrir os contratos */
  recolhivel?: boolean;
  /** pré-digitação do aumento junto com o pedido de hoje (opcional, desmarcada) */
  aumento?: { marcado: boolean; alternar: () => void; marcados?: Set<string>; alternarBen?: (chave: string) => void; total?: number };
}) {
  const p = analise?.portabilidade;
  const mc = analise?.margemComplementar;
  const bens = analise?.beneficios ?? [];
  const grupos = p ? [...new Set(p.contratos.map((c) => c.beneficio ?? ""))].map((chave) => ({
    chave, beneficio: bens.find((b) => b.chave === chave), contratos: p.contratos.filter((c) => (c.beneficio ?? "") === chave),
  })) : [];
  return (
    <>
      {p && recolhivel && <PortabilidadeRecolhivel banco={p.banco} grupos={grupos} marcados={marcados} alternar={alternar} />}
      {p && !recolhivel && grupos.map((g) => {
        const troco = g.contratos.filter((c) => marcados.has(c.id)).reduce((t, c) => t + c.troco, 0);
        return (
          <Card key={g.chave || "x"} className="space-y-3 p-0">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borda px-4 py-3">
              <div>
                <p className="flex items-center gap-2 font-bold text-titulo"><ArrowRightLeft className="h-5 w-5 text-marca" /> Portabilidade{g.beneficio ? ` · ${g.beneficio.especie}` : ""}</p>
                <p className="text-sm">
                  {g.beneficio?.nbFinal ? `Benefício final ${g.beneficio.nbFinal}. ` : ""}Marque os contratos que o cliente quer trazer para {p.banco ?? "o banco da proposta"}.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs">Troco dos marcados</p>
                <p className="text-xl font-bold text-titulo">{moeda(troco)}</p>
              </div>
            </div>
            <div className="overflow-x-auto px-1">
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
                        <td className="px-3 py-2">{c.bancoAtual ?? "-"}</td>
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
            <p className="border-t border-borda px-4 py-3 text-xs text-texto/80">Valores da consulta; o extrato deste benefício confirma saldo e parcela.</p>
          </Card>
        );
      })}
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
            <p className="text-xl font-bold text-titulo">+ {moeda(aumento?.total ?? mc.valor)}</p>
            {aumentosDe(analise).length > 1 ? <p className="text-xs">{aumentosDe(analise).length} benefícios · um pedido por benefício</p>
              : <p className="text-xs">{mc.prazo}x de {moeda(mc.parcela)}{mc.banco ? ` · ${mc.banco}` : ""}</p>}
          </div>
          {aumento?.marcado && <div className="w-full"><ListaAumentos analise={analise} marcados={aumento.marcados} alternar={aumento.alternarBen} /></div>}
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
