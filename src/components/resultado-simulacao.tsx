"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Check, ChevronDown, FileText, IdCard, Landmark, Smartphone } from "lucide-react";
import { PassosDepoisDoPedido } from "@/components/passos-depois";
import { ComoFazer } from "@/components/como-fazer";
import { PortabilidadeERefin, SemEmprestimoNovo } from "@/components/sem-emprestimo-novo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useRota } from "@/lib/fluxo";
import { mascaraCpf, moeda } from "@/lib/formato";
import { aumentosDe, type LinhaSelecionada, type Oferta, type OpcaoPorta, type Simulacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { ajustarOferta, lerValor, type ModoSimulacao } from "@/lib/oferta";
import { apiMesa, type OpcaoTabela, type TabelasNovo } from "@/lib/mesa";
import { api } from "@/lib/api";

/** O que já vem marcado quando a simulação chega: o novo nos benefícios com margem, todos os contratos e o aumento. */
function marcadosIniciais(r: Simulacao) {
  const bs = r.analise?.beneficios ?? [];
  const ativos = bs.filter((b) => b.novo || b.margem > 0);
  return {
    novos: new Set(r.ofertas.length || bs.some((b) => b.novo) ? (bs.length ? (ativos.length ? ativos : bs.slice(0, 1)).map((b) => b.chave) : ["REF"]) : []),
    contratos: new Set((r.analise?.portabilidade?.contratos ?? []).map((c) => c.id)),
    aumento: !!r.analise?.margemComplementar,   // entra marcado: quem simula vê o total possível e desmarca no resumo
  };
}

/**
 * Resultado da simulação (parceiro, 11/12): novo por benefício, portabilidade por contrato e aumento, com o resumo do pedido.
 * 21/12: saiu da página /parceiro/simular para a Minha mesa do vendedor usar o mesmo quadro (embutido = sem cabeçalho
 * e sem os cartões de ajuda, numa coluna só).
 */
/** 29/12 (Carrera + motor): o time escolhe a tabela do banco para o novo. Lista = a mesma do Gerar pedido do motor (só as
 *  liberadas, sem cartão, iletrado só para quem não é alfabetizado). Tabela que libera menos que a do motor pede motivo. */
type Escolha = { o: OpcaoTabela; motivo: string; menor: boolean; valor: number };
/** 30/12 (Carrera): na reversão, o banco que recusou o contrato. Nome normalizado para comparar ("Banco Pan" = "PAN"). */
const nomeBanco = (b?: string | null) => String(b ?? "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^BANCO\s+/, "").replace(/\s+(S\.?A\.?|CONSIGNADO)$/, "").trim();
const mesmoBanco = (a?: string | null, b?: string | null) => { const x = nomeBanco(a), y = nomeBanco(b); return !!x && !!y && (x === y || x.startsWith(y + " ") || y.startsWith(x + " ")); };

/** 29/12 (Carrera, via motor): motivos sugeridos para trocar a tabela; "Outro" abre o texto. Grava o texto do motivo. */
const MOTIVOS_TROCA = ["Política de crédito da instituição", "SRCC (restrição)", "Não Me Perturbe"];
function MotivoTroca({ valor, mudar }: { valor: string; mudar: (m: string) => void }) {
  const fixo = MOTIVOS_TROCA.includes(valor);
  const [outro, setOutro] = useState(!!valor && !fixo);
  return (
    <span className="mt-1 block space-y-1">
      <select value={outro ? "OUTRO" : fixo ? valor : ""} onChange={(e) => { const v = e.target.value; if (v === "OUTRO") { setOutro(true); mudar(""); } else { setOutro(false); mudar(v); } }}
        className="h-8 w-full rounded-lg border border-borda bg-white px-2 text-xs">
        <option value="">Escolha o motivo</option>
        {MOTIVOS_TROCA.map((m) => <option key={m} value={m}>{m}</option>)}
        <option value="OUTRO">Outro (escrever)</option>
      </select>
      {outro && <input value={valor} onChange={(e) => mudar(e.target.value)} placeholder="Escreva o motivo" autoFocus
        className="h-8 w-full rounded-lg border border-borda bg-white px-2 text-xs" />}
    </span>
  );
}

function EscolhaTabela({ cpf, prazo, valorLinha, escolha, escolher, evitar, motivoPadrao }: {
  cpf: string; prazo: number; valorLinha: number; escolha?: Escolha; escolher: (e?: Escolha) => void; evitar?: string; motivoPadrao?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [tabs, setTabs] = useState<TabelasNovo>();
  const [falha, setFalha] = useState("");
  useEffect(() => {   // 29/12 (Carrera): já mostra a primeira opção (a do motor); as outras só no gatilho
    if (tabs) return;
    apiMesa.tabelasNovo(cpf).then(setTabs).catch(() => setFalha("Não foi possível ler as tabelas agora."));
  }, [tabs, cpf]);
  const ofs = tabs?.ofertas ?? [];
  const ref = ofs.find((x) => x.prazo === prazo && x.doMotor) ?? ofs.find((x) => x.doMotor);
  const escala = ref && ref.valor_max > 0 ? Math.min(1, valorLinha / ref.valor_max) : 1;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const libera = (x: OpcaoTabela) => r2(x.valor_max * escala);
  const fora = (x: OpcaoTabela) => { const v = Math.min(valorLinha, libera(x)); return (x.valor_min_tabela && v < x.valor_min_tabela) || (x.valor_max_tabela && v > x.valor_max_tabela) ? "fora do mínimo/máximo da tabela" : ""; };
  const menor = !!escolha?.menor;
  // reversão: a do motor é do banco que recusou -> já escolhe a melhor de outro banco, com o motivo da reversão
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    if (auto || escolha || !evitar || !ref || !mesmoBanco(ref.banco, evitar)) return;
    const alt = ofs.filter((x) => !mesmoBanco(x.banco, evitar) && !fora(x)).sort((a, b) => libera(b) - libera(a))[0];
    setAuto(true);
    if (alt) escolher({ o: alt, motivo: motivoPadrao ?? "", menor: libera(alt) < libera(ref) - 0.01, valor: r2(Math.min(valorLinha, libera(alt))) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs, evitar]);
  return (
    <div className="rounded-lg bg-bloco/60 px-2.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="font-semibold text-titulo">Tabela:</span>
        {escolha ? <span><b className="text-titulo">{escolha.o.banco} · {escolha.o.tabela}</b> · {escolha.o.prazo}x · {moeda(escolha.valor)} <span className="text-texto/70">(escolhida)</span></span>
          : ref ? <span><b className="text-titulo">{ref.banco} · {ref.tabela}</b> · {ref.prazo}x · {moeda(Math.min(valorLinha, libera(ref)))} <span className="text-texto/70">(a do motor)</span></span>
          : <span className="text-texto/70">{falha || (tabs && !tabs.ok ? "sem análise vigente do motor" : tabs ? "a do motor" : "lendo…")}</span>}
        {ofs.length > 1 && (
          <button type="button" onClick={() => setAberto(!aberto)} className="ml-auto font-semibold text-marca hover:underline">
            {aberto ? "Fechar" : `Outras tabelas (${ofs.length - 1})`}</button>
        )}
        {escolha && <button type="button" onClick={() => escolher(undefined)} className="font-semibold text-texto/70 hover:underline">Voltar à do motor</button>}
      </div>
      {aberto && (
        <div className="mt-1.5 space-y-1">
          {tabs?.soIletrado && <p className="font-semibold text-alerta-texto">Cliente não alfabetizado: só a tabela de iletrado.</p>}
          {ofs.map((x) => {
            const dif = ref ? libera(x) - libera(ref) : 0;
            const mot = fora(x);
            const atual = escolha ? escolha.o.config_id === x.config_id && escolha.o.prazo === x.prazo : x.doMotor && x.prazo === prazo;
            return (
              <button key={`${x.config_id}-${x.prazo}`} type="button" disabled={!!mot}
                onClick={() => { setAberto(false); escolher(x.doMotor && x.prazo === prazo ? undefined : { o: x, motivo: escolha?.motivo ?? "", menor: !!ref && libera(x) < libera(ref) - 0.01, valor: r2(Math.min(valorLinha, libera(x))) }); }}
                className={cn("flex w-full items-start justify-between gap-2 rounded-lg border px-2 py-1.5 text-left", atual ? "border-marca bg-gelo" : "border-borda bg-white hover:bg-gelo", mot && "opacity-50")}>
                <span><b className="text-titulo">{x.banco} · {x.tabela}</b> · {x.prazo}x{x.doMotor ? " · a do motor neste prazo" : ""}
                  {evitar && mesmoBanco(x.banco, evitar) && <span className="block font-semibold text-erro">recusou o contrato (reversão)</span>}
                  {mot && <span className="block text-erro">{mot}</span>}</span>
                <span className="whitespace-nowrap text-right font-semibold tabular-nums text-titulo">{moeda(libera(x))}
                  <span className="block text-[11px] font-normal text-texto/70">parcela {moeda(r2(libera(x) * x.coeficiente))}</span>
                  {ref && Math.abs(dif) > 0.01 && <span className={cn("block text-[11px]", dif < 0 ? "text-erro" : "text-sucesso-texto")}>{dif < 0 ? "−" : "+"}{moeda(Math.abs(dif))} vs. motor</span>}</span>
              </button>
            );
          })}
        </div>
      )}
      {escolha && menor && (
        <div className="mt-1.5 block">
          <span className="font-semibold text-erro">{ref ? `Libera ${moeda(libera(ref) - libera(escolha.o))} a menos que a do motor.` : "Libera menos que a do motor."} Motivo (obrigatório):</span>
          <MotivoTroca valor={escolha.motivo} mudar={(m) => escolher({ ...escolha, motivo: m })} />
        </div>
      )}
    </div>
  );
}

type EscolhaPorta = { o: OpcaoPorta; motivo: string };
type ContratoPorta = { id: string; bancoAtual?: string | number | null; troco: number; novoPrazo?: number | null; tabela?: string | null; opcoes?: OpcaoPorta[] };

/** 30/12 (motor): portabilidade por contrato. Uma linha por contrato com o banco do motor; "trocar" abre os bancos que o motor
 *  ranqueou para aquele contrato (uma tabela por banco). O ranking do motor é por comissão: mostra a diferença de troco para os dois lados. */
function BlocoPorta({ titulo, cs, bancoMotor, escolhas, escolher, evitar }: {
  titulo: string; cs: ContratoPorta[]; bancoMotor?: string | null; escolhas: Record<string, EscolhaPorta>; escolher: (id: string, e?: EscolhaPorta) => void; evitar?: string;
}) {
  const [aberto, setAberto] = useState("");
  const tx = (t?: number | null) => (t != null ? `${t.toFixed(2).replace(".", ",")}% a.m.` : "juros não informado");
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-texto/70">{titulo}</p>
      <div className="rounded-lg bg-bloco/60 px-2.5 py-1.5 text-xs">
        {cs.map((c) => {
          const ops = c.opcoes ?? [];
          const ref = ops.find((o) => o.doMotor);
          const e = escolhas[c.id];
          const at = e?.o ?? ref;
          const menor = !!e && !!ref && e.o.troco < ref.troco - 0.01;
          return (
            <div key={c.id} className="border-b border-borda/60 py-1 last:border-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0"><b className="text-titulo">{String(c.bancoAtual || "Contrato")}</b>
                  <span className={cn(e ? "font-semibold text-alerta-texto" : "text-texto/70")}> → {at?.banco || bancoMotor || "motor"}{(at?.novoPrazo ?? c.novoPrazo) ? ` ${at?.novoPrazo ?? c.novoPrazo}x` : ""}</span>
                  {ops.length > 1 && <button type="button" onClick={() => setAberto(aberto === c.id ? "" : c.id)} className="ml-1.5 font-semibold text-marca hover:underline">{aberto === c.id ? "fechar" : "trocar"}</button>}
                  {e && <button type="button" onClick={() => escolher(c.id)} className="ml-1.5 font-semibold text-texto/70 hover:underline">voltar</button>}
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums text-titulo">{moeda(at?.troco ?? c.troco)}</span>
              </div>
              {aberto === c.id && (
                <div className="mt-1 space-y-1">
                  {ops.map((o) => {
                    const dif = ref ? o.troco - ref.troco : 0;
                    const atual = (e ? e.o : ref) === o;
                    return (
                      <button key={`${o.banco}-${o.tabela}`} type="button" onClick={() => { setAberto(""); escolher(c.id, o.doMotor ? undefined : { o, motivo: e?.motivo ?? "" }); }}
                        className={cn("flex w-full items-start justify-between gap-2 rounded-lg border px-2 py-1 text-left", atual ? "border-marca bg-gelo" : "border-borda bg-white hover:bg-gelo")}>
                        <span><b className="text-titulo">{o.banco}</b>{o.tabela ? ` · ${o.tabela}` : ""}{o.novoPrazo ? ` · ${o.novoPrazo}x` : ""}{o.doMotor ? " · a do motor" : ""}
                          {evitar && mesmoBanco(o.banco, evitar) && <span className="block font-semibold text-erro">recusou o contrato (reversão)</span>}
                          <span className="block text-[11px] text-texto/70">{tx(o.taxa)}</span></span>
                        <span className="whitespace-nowrap text-right font-semibold tabular-nums text-titulo">{moeda(o.troco)}
                          {ref && Math.abs(dif) > 0.01 && <span className={cn("block text-[11px]", dif < 0 ? "text-erro" : "text-sucesso-texto")}>{dif < 0 ? "−" : "+"}{moeda(Math.abs(dif))} de troco</span>}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {e && menor && (
                <div className="mt-1 block">
                  <span className="font-semibold text-erro">Troco {moeda(ref!.troco - e.o.troco)} menor que o do motor. Motivo (obrigatório):</span>
                  <MotivoTroca valor={e.motivo} mudar={(m) => escolher(c.id, { ...e, motivo: m })} />
                </div>
              )}
            </div>
          );
        })}
        {!cs.some((c) => (c.opcoes ?? []).length > 1) && <p className="pt-0.5 text-[11px] text-texto/60">Sem outros bancos para estes contratos.</p>}
      </div>
    </div>
  );
}

/** Aumento: só a oferta do motor até ele mandar a lista por benefício. */
function BlocoFixo({ titulo, itens }: { titulo: string; itens: { de: string; para: string; valor: number }[] }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-texto/70">{titulo}</p>
      <div className="rounded-lg bg-bloco/60 px-2.5 py-1.5 text-xs">
        {itens.map((x, i) => (
          <div key={i} className="flex items-baseline justify-between gap-2 border-b border-borda/60 py-1 last:border-0">
            <span className="min-w-0 truncate"><b className="text-titulo">{x.de}</b>{x.para ? <span className="text-texto/70"> → {x.para}</span> : null}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-titulo">{moeda(x.valor)}</span>
          </div>
        ))}
        <p className="pt-0.5 text-[11px] text-texto/60">Tabela do motor · outras opções quando o motor mandar a lista.</p>
      </div>
    </div>
  );
}

/** Mesa larga: o quadro "Tabelas do pedido" vai para a coluna da direita (29/12, Carrera). Abaixo de 1280px fica no resumo. */
function useAlvoLateral(ativo: boolean) {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const mq = window.matchMedia("(min-width: 1280px)");
    const ver = () => setAlvo(mq.matches ? document.getElementById("mesa-tabelas-pedido") : null);
    ver(); const t = setTimeout(ver, 300);
    mq.addEventListener("change", ver);
    return () => { clearTimeout(t); mq.removeEventListener("change", ver); };
  }, [ativo]);
  return alvo;
}

export function ResultadoSimulacao({ sim, onNova, embutido, reversao }: { sim: Simulacao; onNova?: () => void; embutido?: boolean; reversao?: { banco?: string; rotulo: string } }) {
  const router = useRouter();
  const rota = useRota();
  const [ini] = useState(() => marcadosIniciais(sim));
  const [escolhido, setEscolhido] = useState<number | undefined>(sim.ofertas[0]?.prazo);
  const [modo, setModo] = useState<ModoSimulacao>("limite");
  const [alvoTxt, setAlvoTxt] = useState("");
  // Seleção do pedido (Carrera, 11/12): novo por benefício e portabilidade por contrato
  const [novosMarcados, setNovosMarcados] = useState<Set<string>>(ini.novos);
  const [contratosMarcados, setContratosMarcados] = useState<Set<string>>(ini.contratos);
  const [comAumento, setComAumento] = useState(ini.aumento);
  const [ausMarc, setAusMarc] = useState(() => new Set(aumentosDe(sim.analise).map((x) => x.chave)));   // 30/12: um aumento por benefício
  const alternarAu = (c: string) => setAusMarc((m) => { const n = new Set(m); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>({});
  const [escolhasPort, setEscolhasPort] = useState<Record<string, EscolhaPorta>>({});   // 30/12: banco escolhido por contrato   // 29/12: tabela escolhida pelo time, por benefício
  // quem é do time escolhe tabela também fora da Mesa (ex.: pedido de reversão, que abre a simulação em outra aba)
  const [equipe, setEquipe] = useState(!!embutido);
  useEffect(() => { if (!embutido) api.eu().then((u) => setEquipe(!!u.equipe)).catch(() => undefined); }, [embutido]);
  const [faltaMotivo, setFaltaMotivo] = useState(false);
  const alvo = lerValor(alvoTxt);
  const linhas = sim.ofertas.map((o) => ajustarOferta(o, modo, alvo));

  // atualização pelo valor anterior: "marcar o benefício" alterna vários contratos de uma vez
  const alternar = (_set: Set<string>, fn: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) => fn((atual) => {
    const n = new Set(atual);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  function pedirAnalise() {
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    router.push(rota("/parceiro/pedido/analise"));
  }

  const an = sim.analise;
  const bens = an?.beneficios ?? [];
  // PADRAO-MULTI (12/12): com 2 benefícios, a oferta do prazo escolhido é dividida pela margem de cada um (o motor faz igual)
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const comMargem = bens.filter((b) => b.margem > 0);
  const somaMargem = comMargem.reduce((t, b) => t + b.margem, 0);
  const ofPrazo = sim.ofertas.find((o) => o.prazo === escolhido) ?? sim.ofertas[0];
  const porMargem = comMargem.length >= 2 && !!ofPrazo && somaMargem > 0;
  const comNovo = porMargem
    ? comMargem.map((b) => ({ ...b, novo: { ...ofPrazo!, valorLiberado: r2(ofPrazo!.valorLiberado * b.margem / somaMargem), parcela: r2(ofPrazo!.parcela * b.margem / somaMargem) } }))
    : bens.filter((b) => b.novo);
  const multi = comNovo.length >= 2;
  const chaveUnica = (bens.find((b) => b.margem > 0) ?? bens[0])?.chave ?? "REF";
  const melhor = sim.ofertas[0];
  const cabem = linhas.filter((o) => o.cabe);
  const sel = cabem.find((o) => o.prazo === escolhido) ?? cabem[0];
  const MODOS: [ModoSimulacao, string][] = [["limite", "Limite total"], ["credito", "Valor do crédito"], ["parcela", "Valor da parcela"]];
  const pct = (t?: number | null) => (t != null ? `${t.toFixed(2).replace(".", ",")}%` : "-");
  // só a taxa de juros da tabela do banco (Carrera, 11/12)
  const taxa = (t?: number | null) => (t != null ? `juros ${pct(t)} a.m.` : "");
  const rotuloBen = (chave: string) => {
    const b = bens.find((x) => x.chave === chave);
    return b ? `Benefício ${b.especie.toLowerCase()}${b.nbFinal ? ` · final ${b.nbFinal}` : ""}` : "Benefício";
  };
  const margemTotal = an?.margem ?? sim.margemDisponivel;
  const melhorTotal = multi && !porMargem ? comNovo.reduce((t, b) => t + (b.novo?.valorLiberado ?? 0), 0) : melhor?.valorLiberado ?? 0;
  const contratos = an?.portabilidade?.contratos ?? [];
  // Simulador por valor/parcela com 2 benefícios: o valor digitado é o total; enche primeiro o benefício de maior margem
  const ajust: Record<string, Oferta & { cabe: boolean }> = {};
  let sobra = 0;
  if (multi) {
    let resto = modo !== "limite" && alvo > 0 ? alvo : Infinity;
    for (const b of [...comNovo].sort((x, y) => y.margem - x.margem)) {
      const o = b.novo!;
      if (!novosMarcados.has(b.chave) || resto === Infinity) { ajust[b.chave] = { ...o, cabe: true }; continue; }
      const teto = modo === "credito" ? o.valorLiberado : o.parcela;
      const parte = Math.min(resto, teto);
      ajust[b.chave] = parte > 0.004 ? { ...ajustarOferta(o, modo, parte), cabe: true } : { ...o, valorLiberado: 0, parcela: 0, cabe: false };
      resto -= parte;
    }
    sobra = resto !== Infinity && resto > 0.004 ? resto : 0;
  }
  const novoDe = (chave: string) => ajust[chave];

  // Resumo do que vai no pedido: uma linha por benefício e produto
  type Resumo = { tipo: "NOVO" | "PORTABILIDADE" | "AUMENTO"; beneficio: string; rotulo: string; valor: number; detalhe: string };
  const resumo: Resumo[] = [];
  const pedido: LinhaSelecionada[] = [];
  const baseNovo: Record<string, { prazo: number; valor: number }> = {};   // linha do motor, antes da tabela escolhida
  if (multi) {
    for (const b of comNovo) {
      const o = novoDe(b.chave);
      if (!novosMarcados.has(b.chave) || !o?.cabe || o.valorLiberado <= 0) continue;
      const e = equipe ? escolhas[b.chave] : undefined;
      baseNovo[b.chave] = { prazo: o.prazo, valor: o.valorLiberado };
      pedido.push({ tipo: "NOVO", beneficio: b.chave, prazo: e ? e.o.prazo : o.prazo, valor: e ? e.valor : o.valorLiberado, ...(e ? { tabela: { config_id: e.o.config_id ?? 0, banco: e.o.banco, tabela: e.o.tabela, prazo: e.o.prazo, motivo: e.motivo.trim() || undefined } } : {}) });
      resumo.push({ tipo: "NOVO", beneficio: b.chave, rotulo: rotuloBen(b.chave), valor: e ? e.valor : o.valorLiberado,
        detalhe: e ? `Novo · ${e.o.prazo}x de ${moeda(Math.round(e.valor * e.o.coeficiente * 100) / 100)} · ${e.o.banco} ${e.o.tabela}` : `Novo · ${o.prazo}x de ${moeda(o.parcela)}` });
    }
  } else if (sel && novosMarcados.has(chaveUnica)) {
    const e = equipe ? escolhas[chaveUnica] : undefined;
    baseNovo[chaveUnica] = { prazo: sel.prazo, valor: sel.valorLiberado };
    pedido.push({ tipo: "NOVO", beneficio: chaveUnica, prazo: e ? e.o.prazo : sel.prazo, valor: e ? e.valor : modo !== "limite" && alvo > 0 ? sel.valorLiberado : undefined,
      ...(e ? { tabela: { config_id: e.o.config_id ?? 0, banco: e.o.banco, tabela: e.o.tabela, prazo: e.o.prazo, motivo: e.motivo.trim() || undefined } } : {}) });
    resumo.push({ tipo: "NOVO", beneficio: chaveUnica, rotulo: bens.length ? rotuloBen(chaveUnica) : "Empréstimo novo", valor: e ? e.valor : sel.valorLiberado,
      detalhe: e ? `Novo · ${e.o.prazo}x de ${moeda(Math.round(e.valor * e.o.coeficiente * 100) / 100)} · ${e.o.banco} ${e.o.tabela}` : `Novo · ${sel.prazo}x de ${moeda(sel.parcela)}` });
  }
  for (const chave of [...new Set(contratos.map((c) => c.beneficio ?? chaveUnica))]) {
    const cs = contratos.filter((c) => (c.beneficio ?? chaveUnica) === chave && contratosMarcados.has(c.id));
    if (!cs.length) continue;
    // 30/12 (motor): a tabela vale para a linha inteira; contrato com banco trocado vira uma linha própria
    const ep = (id: string) => (equipe ? escolhasPort[id] : undefined);
    const doMotor = cs.filter((c) => !ep(c.id));
    if (doMotor.length) pedido.push({ tipo: "PORTABILIDADE", beneficio: chave, contratos: doMotor.map((c) => c.id) });
    for (const c of cs.filter((x) => ep(x.id))) {
      const e = ep(c.id)!;
      pedido.push({ tipo: "PORTABILIDADE", beneficio: chave, contratos: [c.id], tabela: { banco: e.o.banco, tabela: e.o.tabela ?? null, motivo: e.motivo.trim() || undefined } });
    }
    resumo.push({ tipo: "PORTABILIDADE", beneficio: chave, rotulo: rotuloBen(chave), valor: cs.reduce((t, c) => t + (ep(c.id)?.o.troco ?? c.troco), 0),
      detalhe: `Portabilidade · ${cs.length} contrato${cs.length > 1 ? "s" : ""} (troco)` });
  }
  const mc0 = an?.margemComplementar;
  const ausTodos = aumentosDe(an);
  const porBen = ausTodos.length > 1 || !!bens.find((b) => b.aumento);
  const ausSel = comAumento ? ausTodos.filter((x) => ausMarc.has(x.chave)) : [];
  for (const x of ausSel) {
    pedido.push({ tipo: "AUMENTO", beneficio: porBen ? x.chave : chaveUnica });
    resumo.push({ tipo: "AUMENTO", beneficio: porBen ? x.chave : chaveUnica, rotulo: ausTodos.length > 1 ? `Aumento · ${rotuloBen(x.chave).replace(/^Benefício /, "")}` : "Aumento do reajuste",
      valor: x.aumento.valor, detalhe: `Pré-digitação · ${x.aumento.prazo}x de ${moeda(x.aumento.parcela)} · sai no reajuste` });
  }
  // total do aumento (o que está marcado); "mc" segue sendo o quadro do aumento na tela
  const mc = mc0 ? { ...mc0, valor: ausTodos.length > 1 ? ausSel.reduce((t, x) => t + x.aumento.valor, 0) : mc0.valor,
    parcela: ausTodos.length > 1 ? ausSel.reduce((t, x) => t + x.aumento.parcela, 0) : mc0.parcela } : mc0;
  // o total é o que o cliente recebe hoje; o aumento aparece à parte
  const alvoLateral = useAlvoLateral(equipe);
  const novosRes = resumo.filter((r) => r.tipo === "NOVO");
  const portsRes = embutido || equipe ? contratos.filter((c) => contratosMarcados.has(c.id)) : [];
  // reversão: contrato cujo banco do motor é o que recusou -> já vem com o melhor troco de outro banco
  useEffect(() => {
    if (!equipe || !reversao?.banco) return;
    const novas: Record<string, EscolhaPorta> = {};
    for (const c of contratos) {
      const ops = c.opcoes ?? [];
      const ref = ops.find((x) => x.doMotor);
      if (!ref || !mesmoBanco(ref.banco, reversao.banco) || escolhasPort[c.id]) continue;
      const alt = ops.filter((x) => !mesmoBanco(x.banco, reversao.banco)).sort((a, b) => b.troco - a.troco)[0];
      if (alt) novas[c.id] = { o: alt, motivo: `Reversão: ${reversao.rotulo}` };
    }
    if (Object.keys(novas).length) setEscolhasPort((a) => ({ ...novas, ...a }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equipe, reversao?.banco]);
  const trocadas = novosRes.filter((r) => escolhas[r.beneficio]).length + portsRes.filter((c) => escolhasPort[c.id]).length;
  const nBlocos = novosRes.length + portsRes.length + ausSel.length;
  const quadroTabelas = equipe && nBlocos > 0 ? (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-titulo">Tabelas do pedido · {nBlocos}</p>
        <span className={cn("text-xs", trocadas ? "font-semibold text-alerta-texto" : "text-texto/70")}>{trocadas ? `${trocadas} trocada${trocadas > 1 ? "s" : ""}` : "todas a do motor"}</span>
      </div>
      {novosRes.map((r) => {
        const base = baseNovo[r.beneficio];
        return (
          <div key={`tab-${r.beneficio}`} className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-texto/70">Novo · {r.rotulo.replace(/^Benefício /, "")}</p>
            <EscolhaTabela cpf={sim.cpf} prazo={base?.prazo ?? 0} valorLinha={base?.valor ?? r.valor} escolha={escolhas[r.beneficio]}
              evitar={reversao?.banco || undefined} motivoPadrao={reversao ? `Reversão: ${reversao.rotulo}` : undefined}
              escolher={(e) => setEscolhas((a) => { const n = { ...a }; if (e) n[r.beneficio] = e; else delete n[r.beneficio]; return n; })} />
          </div>
        );
      })}
      {[...new Set(portsRes.map((c) => c.beneficio ?? chaveUnica))].map((ben) => {
        const cs = portsRes.filter((c) => (c.beneficio ?? chaveUnica) === ben);
        return <BlocoPorta key={`port-${ben}`} titulo={`Portabilidade · ${bens.length ? rotuloBen(ben).replace(/^Benefício /, "") : "contratos"} · ${cs.length}`}
          cs={cs} bancoMotor={an?.portabilidade?.banco} escolhas={escolhasPort} evitar={reversao?.banco || undefined}
          escolher={(id, e) => setEscolhasPort((a) => { const n = { ...a }; if (e) n[id] = e; else delete n[id]; return n; })} />;
      })}
      {ausSel.length > 0 && <BlocoFixo titulo={`Aumento no reajuste${ausSel.length > 1 ? ` · ${ausSel.length}` : ""}`}
        itens={ausSel.map((x) => ({ de: x.aumento.banco || "Banco do motor", para: `${ausTodos.length > 1 ? `${x.especie || x.chave}${x.nbFinal ? ` ${x.nbFinal}` : ""} · ` : ""}${x.aumento.prazo}x de ${moeda(x.aumento.parcela)}`, valor: x.aumento.valor }))} />}
    </div>
  ) : null;
  const totalPedido = resumo.filter((r) => r.tipo !== "AUMENTO").reduce((t, r) => t + r.valor, 0);
  // Minha mesa (embutido): a linha da portabilidade abre na seta e mostra cada contrato (um contrato, uma jornada), como na
  // composição da Mesa. O pedido segue igual: uma linha de portabilidade por benefício, com os contratos marcados.
  const resumoTela = resumo.filter((r) => r.tipo !== "AUMENTO").map((r) => ({
    ...r, chave: `${r.tipo}-${r.beneficio}`,
    contratos: r.tipo === "PORTABILIDADE" && embutido ? contratos.filter((c) => (c.beneficio ?? chaveUnica) === r.beneficio && contratosMarcados.has(c.id)) : [],
  }));
  const usaLinhas = multi || pedido.some((l) => l.tipo !== "NOVO" || !!l.tabela);

  const emitir = () => {
    if (!pedido.length) return;
    // tabela que libera menos: sem motivo não sai (o servidor confere de novo)
    const semMotivo = pedido.some((l) => l.tipo === "NOVO" && l.tabela && escolhas[l.beneficio]?.menor && (l.tabela.motivo ?? "").length < 5)
      || portsRes.some((c) => { const e = escolhasPort[c.id]; const ref = c.opcoes?.find((o) => o.doMotor); return !!e && !!ref && e.o.troco < ref.troco - 0.01 && e.motivo.trim().length < 5; });
    setFaltaMotivo(semMotivo);
    if (semMotivo) return;
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    if (!usaLinhas && sel) {
      const valor = modo !== "limite" && alvo > 0 ? `&valor=${sel.valorLiberado}` : "";
      router.push(rota(`/parceiro/pedido/novo?prazo=${sel.prazo}${valor}`));
      return;
    }
    sessionStorage.setItem("portal:linhas", JSON.stringify({ linhas: pedido, resumo }));
    router.push(rota("/parceiro/pedido/novo?linhas=1"));
  };

  return (
      <div className="space-y-4">
        {!embutido && <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide">Consignado INSS · {sim.analise?.portabilidade ? "novo, portabilidade e refin" : "empréstimo novo"}</p>
            <h1 className="text-xl font-bold text-titulo md:text-2xl">
              {sim.cadastro?.nome || sim.nome ? `${sim.cadastro?.nome || sim.nome} · ` : ""}CPF {mascaraCpf(sim.cpf)}
            </h1>
          </div>
          {onNova && <Button variante="fantasma" className="h-10 px-3 text-sm" onClick={onNova}>Nova simulação</Button>}
        </div>}

        {sim.ofertas.length === 0 && !sim.analise?.portabilidade ? (
          <SemEmprestimoNovo analise={sim.analise} onAnalise={() => {
            sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
            router.push(rota("/parceiro/pedido/analise"));
          }} onAumento={an?.margemComplementar ? (chaves: string[]) => {
            const sel = aumentosDe(an).filter((x) => chaves.includes(x.chave));
            sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
            sessionStorage.setItem("portal:linhas", JSON.stringify({   // 30/12: um pedido de aumento por benefício
              linhas: sel.map((x) => ({ tipo: "AUMENTO", beneficio: x.chave })),
              resumo: sel.map((x) => ({ tipo: "AUMENTO", beneficio: x.chave, rotulo: bens.length ? rotuloBen(x.chave) : "Aumento do reajuste", valor: x.aumento.valor,
                detalhe: `Aumento (pré-digitação) · ${x.aumento.prazo}x de ${moeda(x.aumento.parcela)}` })),
            }));
            router.push(rota("/parceiro/pedido/novo?linhas=1"));
          } : undefined} />
        ) : (
        <div className={cn("grid gap-4", !embutido && "md:grid-cols-[1fr_320px] md:gap-6")}>
          <div className="space-y-4">
            {bens.length >= 2 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{bens.length} benefícios:</span>
                {bens.map((x) => (
                  <span key={x.chave} className="rounded-full bg-bloco px-3 py-1 font-semibold text-titulo">
                    {x.especie}{x.nbFinal ? <span className="font-normal text-texto/80"> · final {x.nbFinal}</span> : null}
                  </span>
                ))}
              </div>
            )}
            {sim.analise?.precisaExtrato && (
              <p className="rounded-xl border border-destaque/40 bg-destaque-suave p-3 text-sm text-alerta-texto">
                Cliente com contratos ativos: os valores abaixo são <strong>prévia</strong>. O extrato do INSS, enviado no pedido, confirma ou ajusta.
              </p>
            )}
            {(sim.ofertas.length > 0 || !!sim.analise?.portabilidade?.contratos?.length || !!sim.analise?.margemComplementar) && (
              <p className="text-xs font-bold text-titulo">Desmarque as opções que não deseja incluir no pedido.</p>
            )}
            <p className="text-sm font-bold uppercase tracking-wide text-titulo">Empréstimo novo</p>
            {sim.ofertas.length === 0 ? (
              <Card className="text-sm">Sem margem para empréstimo novo agora.</Card>
            ) : (<>
            <div className="grid gap-3 sm:grid-cols-3">
              <Card className="bg-gelo">
                <p className="text-xs font-medium">Margem livre</p>
                <p className="text-xl font-bold text-titulo">{moeda(margemTotal)}</p>
                <p className="text-xs">parcela máxima por mês{multi ? `, soma dos ${comNovo.length} benefícios` : ""}</p>
              </Card>
              <Card className="bg-gelo sm:col-span-2">
                <p className="text-xs font-medium">Melhor oferta</p>
                <p className="text-xl font-bold text-titulo">{moeda(melhorTotal)}</p>
                <p className="text-xs">{multi
                  ? porMargem ? `${melhor.prazo}x de ${moeda(melhor.parcela)} · ${taxa(melhor.taxaMensal)} · soma dos ${comNovo.length} benefícios`
                    : comNovo.map((b) => `${b.especie}: ${moeda(b.novo!.valorLiberado)}`).join(" + ")
                  : `${melhor.prazo}x de ${moeda(melhor.parcela)} · ${taxa(melhor.taxaMensal)}${melhor.banco ? ` · ${melhor.banco}` : ""}`}</p>
              </Card>
            </div>

            {multi ? (
            <Card className="p-0">
              <div className="flex flex-wrap items-end gap-3 border-b border-borda px-4 py-3">
                <div className="flex rounded-xl border border-borda p-1" role="tablist" aria-label="Simular por">
                  {MODOS.map(([m, t]) => (
                    <button key={m} role="tab" aria-selected={modo === m}
                      onClick={() => { setModo(m); setAlvoTxt(""); }}
                      className={cn("rounded-lg px-3 py-2 text-sm font-semibold", modo === m ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                      {t}
                    </button>
                  ))}
                </div>
                {modo !== "limite" && (
                  <label className="flex items-center gap-2 text-sm">
                    {modo === "credito" ? "Crédito de" : "Parcela de"}
                    <span className="flex h-10 items-center rounded-xl border border-borda bg-white px-3 focus-within:border-marca">
                      R$&nbsp;<input autoFocus inputMode="decimal" className="w-28 bg-transparent text-base font-semibold text-titulo outline-none"
                        placeholder={modo === "credito" ? "5.000" : "300"} value={alvoTxt} onChange={(e) => setAlvoTxt(e.target.value)} />
                    </span>
                  </label>
                )}
              </div>
              {porMargem && sim.ofertas.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-borda px-4 py-3 text-sm">
                  <span className="font-medium">Prazo:</span>
                  {sim.ofertas.map((o) => (
                    <button key={o.prazo} type="button" onClick={() => setEscolhido(o.prazo)}
                      className={cn("rounded-full border px-3 py-1 font-semibold", o.prazo === ofPrazo?.prazo ? "border-marca bg-marca text-white" : "border-borda text-titulo hover:bg-gelo")}>
                      {o.prazo}x
                    </button>
                  ))}
                </div>
              )}
              <p className="border-b border-borda px-4 py-3 text-sm">
                {modo === "limite" ? "Uma linha por benefício. Marque em qual (ou quais) o cliente quer o novo."
                  : alvo > 0 ? (sobra > 0 ? `Passa do limite dos benefícios marcados em ${moeda(sobra)}. Mostramos o máximo.` : "O valor é dividido entre os benefícios marcados, primeiro o de maior margem.")
                  : `Digite o ${modo === "credito" ? "crédito" : "valor da parcela"} total que o cliente quer.`}
              </p>
              <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide">
                  <tr className="border-b border-borda">
                    <th className="w-10 px-4 py-2" />
                    <th className="px-4 py-2">Prazo</th>
                    <th className="px-4 py-2">Parcela</th>
                    <th className="px-4 py-2">Valor liberado</th>
                    <th className="px-4 py-2">Juros a.m.</th>
                    <th className="px-4 py-2">Banco</th>
                  </tr>
                </thead>
                {comNovo.map((b) => {
                  const o = novoDe(b.chave);
                  const on = novosMarcados.has(b.chave);
                  const alt = alternar(novosMarcados, setNovosMarcados);
                  return (
                    <tbody key={b.chave}>
                      <tr className="bg-gelo">
                        <td colSpan={6} className="px-4 py-2 text-xs font-bold uppercase tracking-wide text-titulo">{rotuloBen(b.chave)}</td>
                      </tr>
                      <tr onClick={() => alt(b.chave)} className={cn("cursor-pointer border-b border-borda", on ? "bg-marca/5" : "text-texto/60 hover:bg-gelo")}>
                        <td className="px-4 py-3">
                          <input type="checkbox" aria-label={`Novo no ${rotuloBen(b.chave)}`} className="h-5 w-5 accent-marca" checked={on}
                            onChange={() => alt(b.chave)} onClick={(e) => e.stopPropagation()} />
                        </td>
                        <td className="px-4 py-3 font-semibold text-titulo">{o.prazo} meses</td>
                        <td className="px-4 py-3">{moeda(o.parcela)}</td>
                        <td className="px-4 py-3 text-base font-bold text-titulo">{o.cabe ? moeda(o.valorLiberado) : <span className="text-sm font-medium">Não precisa</span>}</td>
                        <td className="px-4 py-3">{pct(o.taxaMensal)}</td>
                        <td className="px-4 py-3">{o.banco ?? ""}</td>
                      </tr>
                    </tbody>
                  );
                })}
                <tbody>
                  <tr className="font-bold text-titulo">
                    <td />
                    <td className="px-4 py-3">Total marcado</td>
                    <td className="px-4 py-3">{moeda(comNovo.filter((b) => novosMarcados.has(b.chave)).reduce((t, b) => t + novoDe(b.chave).parcela, 0))}</td>
                    <td className="px-4 py-3 text-base">{moeda(comNovo.filter((b) => novosMarcados.has(b.chave)).reduce((t, b) => t + novoDe(b.chave).valorLiberado, 0))}</td>
                    <td colSpan={2} />
                  </tr>
                </tbody>
              </table>
              </div>
            </Card>
            ) : (
            <Card className="p-0">
              {(bens.length === 1 || contratos.length > 0) && (
                <label className="flex cursor-pointer items-center gap-3 border-b border-borda bg-gelo px-4 py-2 text-xs font-bold uppercase tracking-wide text-titulo">
                  {contratos.length > 0 && (
                    <input type="checkbox" className="h-5 w-5 accent-marca" checked={novosMarcados.has(chaveUnica)}
                      onChange={() => alternar(novosMarcados, setNovosMarcados)(chaveUnica)} />
                  )}
                  {bens.length ? rotuloBen(chaveUnica) : "Empréstimo novo"}{contratos.length > 0 ? " · incluir o novo no pedido" : ""}
                </label>
              )}
              <div className="flex flex-wrap items-end gap-3 border-b border-borda px-4 py-3">
                <div className="flex rounded-xl border border-borda p-1" role="tablist" aria-label="Simular por">
                  {MODOS.map(([m, t]) => (
                    <button key={m} role="tab" aria-selected={modo === m}
                      onClick={() => { setModo(m); setAlvoTxt(""); }}
                      className={cn("rounded-lg px-3 py-2 text-sm font-semibold", modo === m ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                      {t}
                    </button>
                  ))}
                </div>
                {modo !== "limite" && (
                  <label className="flex items-center gap-2 text-sm">
                    {modo === "credito" ? "Crédito de" : "Parcela de"}
                    <span className="flex h-10 items-center rounded-xl border border-borda bg-white px-3 focus-within:border-marca">
                      R$&nbsp;<input autoFocus inputMode="decimal" className="w-28 bg-transparent text-base font-semibold text-titulo outline-none"
                        placeholder={modo === "credito" ? "5.000" : "300"} value={alvoTxt} onChange={(e) => setAlvoTxt(e.target.value)} />
                    </span>
                  </label>
                )}
              </div>
              <p className="border-b border-borda px-4 py-3 text-sm">
                {modo === "limite" ? "Mostre os prazos ao cliente e marque o escolhido."
                  : alvo > 0 ? (cabem.length ? "Prazos em que esse valor cabe na margem do cliente." : "Esse valor não cabe na margem em nenhum prazo.")
                  : "Digite o valor para ver os prazos."}
              </p>
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="text-xs uppercase tracking-wide">
                  <tr className="border-b border-borda">
                    <th className="w-10 px-4 py-2" />
                    <th className="px-4 py-2">Prazo</th>
                    <th className="px-4 py-2">Parcela</th>
                    <th className="px-4 py-2">Valor liberado</th>
                    <th className="px-4 py-2">Juros a.m.</th>
                    <th className="px-4 py-2">Banco</th>
                  </tr>
                </thead>
                <tbody role="radiogroup" aria-label="Prazos">
                  {linhas.map((o) => {
                    const ativo = !!sel && o.cabe && o.prazo === sel.prazo;
                    return (
                      <tr key={o.prazo} role="radio" aria-checked={ativo} aria-disabled={!o.cabe} tabIndex={o.cabe ? 0 : -1}
                        onClick={() => o.cabe && setEscolhido(o.prazo)}
                        onKeyDown={(e) => o.cabe && (e.key === "Enter" || e.key === " ") && setEscolhido(o.prazo)}
                        className={cn("border-b border-borda last:border-0", !o.cabe ? "text-texto/50" : ativo ? "cursor-pointer bg-marca/5" : "cursor-pointer hover:bg-gelo")}>
                        <td className="px-4 py-3">
                          <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border-2", ativo ? "border-marca bg-marca text-white" : "border-borda")}>
                            {ativo && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-titulo">{o.prazo} meses</td>
                        <td className="px-4 py-3">{moeda(o.parcela)}</td>
                        <td className={cn("px-4 py-3 text-base font-bold", o.cabe && "text-titulo")}>
                          {o.cabe ? moeda(o.valorLiberado) : <span className="text-sm font-medium">Passa do limite</span>}
                        </td>
                        <td className="px-4 py-3">{pct(o.taxaMensal)}</td>
                        <td className="px-4 py-3">{o.banco ?? ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <ul className="space-y-2 p-3 md:hidden" role="radiogroup" aria-label="Prazos">
                {linhas.filter((o) => o.cabe).map((o) => {
                  const ativo = !!sel && o.prazo === sel.prazo;
                  return (
                    <li key={o.prazo}>
                      <button role="radio" aria-checked={ativo} onClick={() => setEscolhido(o.prazo)}
                        className={cn("flex w-full items-center gap-4 rounded-xl border bg-white p-4 text-left",
                          ativo ? "border-marca ring-2 ring-marca/20" : "border-borda")}>
                        <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", ativo ? "border-marca bg-marca text-white" : "border-borda")}>
                          {ativo && <Check className="h-4 w-4" strokeWidth={3} />}
                        </span>
                        <span className="flex-1">
                          <span className="block text-2xl font-bold text-titulo">{moeda(o.valorLiberado)}</span>
                          <span className="block text-sm">{o.prazo}x de {moeda(o.parcela)} · {taxa(o.taxaMensal)}{o.banco ? ` · ${o.banco}` : ""}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
            )}
            </>)}
            <PortabilidadeERefin analise={sim.analise} marcados={contratosMarcados} alternar={alternar(contratosMarcados, setContratosMarcados)}
              aumento={{ marcado: comAumento, alternar: () => setComAumento((x) => !x), marcados: ausMarc, alternarBen: alternarAu, total: ausTodos.length > 1 ? ausTodos.filter((x) => ausMarc.has(x.chave)).reduce((t, x) => t + x.aumento.valor, 0) : undefined }} recolhivel={embutido} />
            <p className="text-xs text-texto/80">Valores de referência da consulta de hoje, sujeitos à análise e à aprovação do banco.</p>
          </div>

          <aside className={cn("space-y-4", !embutido && "md:sticky md:top-6 md:self-start")}>
            <Card className="space-y-3 border-marca">
              <p className="text-xs font-medium uppercase tracking-wide">Resumo do pedido</p>
              {resumo.length ? (
                <>
                  <ul className="divide-y divide-borda text-sm">
                    {resumoTela.map((r) => r.contratos.length ? (
                      <li key={r.chave} className="py-2">
                        <details className="group">
                          <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
                            <span>
                              <span className="block font-semibold text-titulo">{r.rotulo}</span>
                              <span className="block text-xs">{r.detalhe}</span>
                            </span>
                            <span className="flex items-center gap-1 font-semibold tabular-nums text-titulo">{moeda(r.valor)}
                              <ChevronDown className="h-4 w-4 text-marca transition-transform group-open:rotate-180" /></span>
                          </summary>
                          <ul className="mt-2 space-y-1.5 border-l-2 border-borda pl-3">
                            {r.contratos.map((c) => (
                              <li key={c.id} className="flex items-start justify-between gap-3 text-xs">
                                <span><span className="block font-semibold text-titulo">{c.bancoAtual ?? "Contrato"}</span>
                                  {c.parcelasPagas}/{c.parcelasEmAberto} pagas · saldo {moeda(c.saldo)}{c.novoPrazo ? ` · ${c.novoPrazo}x` : ""}</span>
                                <span className="font-semibold tabular-nums text-titulo">{moeda(c.troco)}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </li>
                    ) : (
                      <li key={r.chave} className="flex items-start justify-between gap-3 py-2">
                        <span>
                          <span className="block font-semibold text-titulo">{r.rotulo}</span>
                          <span className="block text-xs">{r.detalhe}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-titulo">{moeda(r.valor)}</span>
                      </li>
                    ))}
                  </ul>
                  {quadroTabelas && (alvoLateral ? createPortal(<Card className="space-y-2">{quadroTabelas}</Card>, alvoLateral)
                    : quadroTabelas)}
                  {quadroTabelas && alvoLateral && <p className="text-xs text-texto/80">Tabelas no quadro ao lado: {trocadas ? `${trocadas} trocada${trocadas > 1 ? "s" : ""}` : "todas a do motor"}.</p>}
                  <div className="flex items-end justify-between border-t border-borda pt-2">
                    <span className="text-sm font-medium">{mc ? "Total hoje" : "Total para o cliente"}</span>
                    <span className="text-2xl font-bold text-titulo">{moeda(totalPedido)}</span>
                  </div>
                  {mc && (
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-sucesso-suave px-3 py-2 text-sm text-sucesso-texto">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-marca" checked={comAumento} onChange={() => setComAumento((x) => !x)} />
                      <span className="flex-1"><span className="block font-semibold">+ Aumento no reajuste</span>
                        <span className="text-xs">Pré-digitação · {mc.prazo}x de {moeda(mc.parcela)}</span></span>
                      <span className={cn("font-semibold tabular-nums", !comAumento && "line-through opacity-60")}>{moeda(mc.valor)}</span>
                    </label>
                  )}
                  {mc && comAumento && (
                    <div className="flex items-end justify-between">
                      <span className="text-sm font-medium">Total com o aumento</span>
                      <span className="text-lg font-bold text-titulo">{moeda(totalPedido + mc.valor)}</span>
                    </div>
                  )}
                  {!multi && sel && novosMarcados.has(chaveUnica) && !(equipe && escolhas[chaveUnica]) && <p className="text-xs">Juros do novo {pct(sel.taxaMensal)} a.m.{sel.banco ? ` · ${sel.banco}` : ""}</p>}
                  <Button className="w-full" onClick={emitir}>Emitir pedido</Button>
                  {faltaMotivo && <p className="text-xs font-semibold text-erro">A tabela escolhida libera menos (ou dá menos troco) que a do motor: escreva o motivo (ao menos 5 letras).</p>}
                  {resumo.length > 1 && <p className="text-xs text-texto/80">Um pedido só, com uma linha por benefício e produto. Cada benefício pede o seu extrato e a sua conta.</p>}
                </>
              ) : (
                <p className="text-sm">{sim.ofertas.length && !sel ? "Nenhum prazo comporta esse valor. Ajuste o valor ou veja o limite total." : "Marque o novo ou os contratos que o cliente quer."}</p>
              )}
            </Card>
            {an?.portabilidade && contratos.length === 0 && (
              <Card className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide">Portabilidade</p>
                <p className="text-2xl font-bold text-titulo">{moeda(an.portabilidade.troco)}</p>
                <p className="text-sm">de troco{an.portabilidade.banco ? ` · ${an.portabilidade.banco}` : ""}</p>
                <Button variante="secundario" className="w-full" onClick={pedirAnalise}>Pedir análise da portabilidade</Button>
              </Card>
            )}
            {!embutido && <>
            <Card className="space-y-4 md:p-5">
              <p className="font-bold text-titulo">Para emitir, tenha em mãos</p>
              <ul className="space-y-4 text-sm">
                {[
                  [IdCard, "Documento com foto", "RG, CIN ou CNH, frente e verso"],
                  [FileText, "Extrato do benefício", "Extrato INSS de hoje, um por benefício"],
                  [Landmark, "Conta para o crédito", "Banco, agência, conta com dígito e tipo, no nome do cliente. Recebe em conta: a mesma do benefício"],
                  [Smartphone, "Celular e e-mail do cliente", "O link de assinatura vai pelo celular; o e-mail é exigido pelos bancos"],
                  [IdCard, "Nome da mãe e do pai", "Como estão no documento"],
                ].map(([Icone, t, d]) => {
                  const I = Icone as typeof IdCard;
                  return (
                    <li key={t as string} className="flex gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destaque-suave text-acao"><I className="h-[18px] w-[18px]" /></span>
                      <span className="min-w-0 flex-1 pt-0.5"><span className="block font-semibold text-titulo">{t as string}</span>{d as string}
                        {t === "Extrato do benefício" && <ComoFazer tema="extrato" className="mt-1.5" />}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card className="md:p-5">
              <PassosDepoisDoPedido />
            </Card>
            </>}
          </aside>
        </div>
        )}
      </div>
  );
}
