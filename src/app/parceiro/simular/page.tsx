"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, FileText, IdCard, Landmark, Smartphone } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { PortabilidadeERefin, SemEmprestimoNovo } from "@/components/sem-emprestimo-novo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cpfValido, mascaraCpf, moeda } from "@/lib/formato";
import type { LinhaSelecionada, Oferta, Simulacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { ajustarOferta, lerValor, type ModoSimulacao } from "@/lib/oferta";

export default function Simular() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [erros, setErros] = useState<{ cpf?: string }>({});
  const [carregando, setCarregando] = useState(false);
  const [falha, setFalha] = useState("");
  const [sim, setSim] = useState<Simulacao>();
  const [escolhido, setEscolhido] = useState<number>();
  const [modo, setModo] = useState<ModoSimulacao>("limite");
  const [alvoTxt, setAlvoTxt] = useState("");
  // Seleção do pedido (Carrera, 11/12): novo por benefício e portabilidade por contrato
  const [novosMarcados, setNovosMarcados] = useState<Set<string>>(new Set());
  const [contratosMarcados, setContratosMarcados] = useState<Set<string>>(new Set());
  const [comAumento, setComAumento] = useState(false);
  const [prazoBen, setPrazoBen] = useState<Record<string, number>>({});   // prazo escolhido por benefício (padrão: a melhor opção)
  const [abertos, setAbertos] = useState<Set<string>>(new Set());         // benefícios com os outros prazos à mostra
  const alvo = lerValor(alvoTxt);
  const linhas = (sim?.ofertas ?? []).map((o) => ajustarOferta(o, modo, alvo));

  async function simular(e: React.FormEvent) {
    e.preventDefault();
    const novos: typeof erros = {};
    if (!cpfValido(cpf)) novos.cpf = "Confira o CPF.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setCarregando(true);
    setFalha("");
    try {
      const r = await api.simular(cpf);
      setSim(r);
      setEscolhido(r.ofertas[0]?.prazo);
      const bs = r.analise?.beneficios ?? [];
      const ativos = bs.filter((b) => b.novo || b.margem > 0);
      setNovosMarcados(new Set(r.ofertas.length || bs.some((b) => b.novo) ? (bs.length ? (ativos.length ? ativos : bs.slice(0, 1)).map((b) => b.chave) : ["REF"]) : []));
      setContratosMarcados(new Set((r.analise?.portabilidade?.contratos ?? []).map((c) => c.id)));
      setComAumento(!!r.analise?.margemComplementar);
      setPrazoBen({});
      setAbertos(new Set());   // entra marcado: o parceiro vê o total possível e desmarca no resumo
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível simular agora.");
    } finally {
      setCarregando(false);
    }
  }

  const alternar = (set: Set<string>, fn: (s: Set<string>) => void) => (id: string) => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id); else n.add(id);
    fn(n);
  };

  function pedirAnalise() {
    if (!sim) return;
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    router.push("/parceiro/pedido/analise");
  }

  if (sim) {
    const an = sim.analise;
    const bens = an?.beneficios ?? [];
    // PADRAO-MULTI (12/12): com 2 benefícios, cada prazo da tabela é dividido entre os benefícios (o motor faz igual).
    // Peso: a margem de cada benefício; sem margem por benefício (endividado), a parcela do novo que o motor calculou.
    // PRAZOS-POR-BENEFICIO (12/12, Carrera): cada linha mostra a melhor opção e abre os outros prazos na seta.
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const comMargem = bens.filter((b) => b.margem > 0);
    const somaMargem = comMargem.reduce((t, b) => t + b.margem, 0);
    const pesoPorMargem = comMargem.length >= 2 && somaMargem > 0;
    const candidatos = pesoPorMargem ? comMargem : bens.filter((b) => b.novo);
    const somaPeso = candidatos.reduce((t, b) => t + (pesoPorMargem ? b.margem : b.novo!.parcela), 0);
    const opcoesDe = (b: (typeof bens)[number]): Oferta[] => {
      const peso = somaPeso > 0 ? (pesoPorMargem ? b.margem : b.novo!.parcela) / somaPeso : 0;
      const ops = sim.ofertas.map((o) => (b.novo && o.prazo === b.novo.prazo ? { ...o, ...b.novo }
        : { ...o, valorLiberado: r2(o.valorLiberado * peso), parcela: r2(o.parcela * peso) }));
      if (b.novo && !ops.some((o) => o.prazo === b.novo!.prazo)) ops.push(b.novo);
      return ops.filter((o) => o.valorLiberado > 0).sort((x, y) => y.prazo - x.prazo);
    };
    const comNovo = candidatos.length >= 2
      ? candidatos.map((b) => {
          const opcoes = opcoesDe(b);
          const melhorB = opcoes.reduce<Oferta | undefined>((m, o) => (!m || o.valorLiberado > m.valorLiberado ? o : m), undefined);
          const novo = opcoes.find((o) => o.prazo === prazoBen[b.chave]) ?? melhorB;
          return { ...b, opcoes, melhorB, novo };
        }).filter((b) => b.novo)
      : bens.filter((b) => b.novo).map((b) => ({ ...b, opcoes: [b.novo!], melhorB: b.novo!, novo: b.novo }));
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
    const melhorTotal = multi ? comNovo.reduce((t, b) => t + (b.melhorB?.valorLiberado ?? 0), 0) : melhor?.valorLiberado ?? 0;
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
    if (multi) {
      for (const b of comNovo) {
        const o = novoDe(b.chave);
        if (!novosMarcados.has(b.chave) || !o?.cabe || o.valorLiberado <= 0) continue;
        pedido.push({ tipo: "NOVO", beneficio: b.chave, prazo: o.prazo, valor: o.valorLiberado });
        resumo.push({ tipo: "NOVO", beneficio: b.chave, rotulo: rotuloBen(b.chave), valor: o.valorLiberado, detalhe: `Novo · ${o.prazo}x de ${moeda(o.parcela)}` });
      }
    } else if (sel && novosMarcados.has(chaveUnica)) {
      pedido.push({ tipo: "NOVO", beneficio: chaveUnica, prazo: sel.prazo, valor: modo !== "limite" && alvo > 0 ? sel.valorLiberado : undefined });
      resumo.push({ tipo: "NOVO", beneficio: chaveUnica, rotulo: bens.length ? rotuloBen(chaveUnica) : "Empréstimo novo", valor: sel.valorLiberado, detalhe: `Novo · ${sel.prazo}x de ${moeda(sel.parcela)}` });
    }
    for (const chave of [...new Set(contratos.map((c) => c.beneficio ?? chaveUnica))]) {
      const cs = contratos.filter((c) => (c.beneficio ?? chaveUnica) === chave && contratosMarcados.has(c.id));
      if (!cs.length) continue;
      pedido.push({ tipo: "PORTABILIDADE", beneficio: chave, contratos: cs.map((c) => c.id) });
      resumo.push({ tipo: "PORTABILIDADE", beneficio: chave, rotulo: rotuloBen(chave), valor: cs.reduce((t, c) => t + c.troco, 0),
        detalhe: `Portabilidade · ${cs.length} contrato${cs.length > 1 ? "s" : ""} (troco)` });
    }
    const mc = an?.margemComplementar;
    if (mc && comAumento) {
      pedido.push({ tipo: "AUMENTO", beneficio: chaveUnica });
      resumo.push({ tipo: "AUMENTO", beneficio: chaveUnica, rotulo: "Aumento do reajuste", valor: mc.valor,
        detalhe: `Pré-digitação · ${mc.prazo}x de ${moeda(mc.parcela)} · sai no reajuste` });
    }
    // o total é o que o cliente recebe hoje; o aumento aparece à parte
    const totalPedido = resumo.filter((r) => r.tipo !== "AUMENTO").reduce((t, r) => t + r.valor, 0);
    const usaLinhas = multi || pedido.some((l) => l.tipo !== "NOVO");

    const emitir = () => {
      if (!pedido.length) return;
      sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
      if (!usaLinhas && sel) {
        const valor = modo !== "limite" && alvo > 0 ? `&valor=${sel.valorLiberado}` : "";
        router.push(`/parceiro/pedido/novo?prazo=${sel.prazo}${valor}`);
        return;
      }
      sessionStorage.setItem("portal:linhas", JSON.stringify({ linhas: pedido, resumo }));
      router.push("/parceiro/pedido/novo?linhas=1");
    };

    return (
      <>
        <Cabecalho titulo="Resultado da simulação" />
        <main className="mx-auto max-w-lg space-y-4 px-4 py-5 md:max-w-6xl md:px-8 md:py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide">Consignado INSS · {sim.analise?.portabilidade ? "novo, portabilidade e refin" : "empréstimo novo"}</p>
              <h1 className="text-xl font-bold text-titulo md:text-2xl">
                {sim.cadastro?.nome || sim.nome ? `${sim.cadastro?.nome || sim.nome} · ` : ""}CPF {mascaraCpf(sim.cpf)}
              </h1>
            </div>
            <Button variante="fantasma" className="h-10 px-3 text-sm" onClick={() => setSim(undefined)}>Nova simulação</Button>
          </div>

          {sim.ofertas.length === 0 && !sim.analise?.portabilidade ? (
            <SemEmprestimoNovo analise={sim.analise} onAnalise={() => {
              sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
              router.push("/parceiro/pedido/analise");
            }} onAumento={an?.margemComplementar ? () => {
              const mc = an.margemComplementar!;
              const chave = bens[0]?.chave ?? "REF";
              sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
              sessionStorage.setItem("portal:linhas", JSON.stringify({
                linhas: [{ tipo: "AUMENTO", beneficio: chave }],
                resumo: [{ tipo: "AUMENTO", beneficio: chave, rotulo: bens.length ? rotuloBen(chave) : "Aumento do reajuste", valor: mc.valor,
                  detalhe: `Aumento (pré-digitação) · ${mc.prazo}x de ${moeda(mc.parcela)}` }],
              }));
              router.push("/parceiro/pedido/novo?linhas=1");
            } : undefined} />
          ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px] md:gap-6">
            <div className="min-w-0 space-y-4">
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
                    ? comNovo.map((b) => `${b.especie}: ${moeda(b.melhorB!.valorLiberado)}`).join(" + ")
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
                <p className="border-b border-borda px-4 py-3 text-sm">
                  {modo === "limite" ? "Uma linha por benefício, já na melhor opção. Na seta, o cliente vê os outros prazos."
                    : alvo > 0 ? (sobra > 0 ? `Passa do limite dos benefícios marcados em ${moeda(sobra)}. Mostramos o máximo.` : "O valor é dividido entre os benefícios marcados, primeiro o de maior margem.")
                    : `Digite o ${modo === "credito" ? "crédito" : "valor da parcela"} total que o cliente quer.`}
                </p>
                <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide">
                    <tr className="border-b border-borda">
                      <th className="w-10 px-4 py-2" />
                      <th className="px-4 py-2">Prazo</th>
                      <th className="px-4 py-2">Parcela</th>
                      <th className="px-4 py-2">Valor liberado</th>
                      <th className="px-4 py-2">Juros a.m.</th>
                      <th className="px-4 py-2">Banco</th>
                      <th className="w-24 px-2 py-2" />
                    </tr>
                  </thead>
                  {comNovo.map((b) => {
                    const o = novoDe(b.chave);
                    const on = novosMarcados.has(b.chave);
                    const alt = alternar(novosMarcados, setNovosMarcados);
                    const aberto = abertos.has(b.chave);
                    const temOutros = b.opcoes.length > 1;
                    const abrir = () => alternar(abertos, setAbertos)(b.chave);
                    return (
                      <tbody key={b.chave}>
                        <tr className="bg-gelo">
                          <td colSpan={7} className="px-4 py-2 text-xs font-bold uppercase tracking-wide text-titulo">{rotuloBen(b.chave)}</td>
                        </tr>
                        <tr onClick={() => alt(b.chave)} className={cn("cursor-pointer border-b border-borda", on ? "bg-marca/5" : "text-texto/60 hover:bg-gelo")}>
                          <td className="px-4 py-3">
                            <input type="checkbox" aria-label={`Novo no ${rotuloBen(b.chave)}`} className="h-5 w-5 accent-marca" checked={on}
                              onChange={() => alt(b.chave)} onClick={(e) => e.stopPropagation()} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-titulo">
                            {o.prazo} meses
                            {b.melhorB && o.prazo === b.melhorB.prazo && temOutros && <span className="ml-2 rounded-full bg-sucesso-suave px-2 py-0.5 text-[11px] font-semibold text-sucesso-texto">melhor</span>}
                          </td>
                          <td className="px-4 py-3">{moeda(o.parcela)}</td>
                          <td className="px-4 py-3 text-base font-bold text-titulo">{o.cabe ? moeda(o.valorLiberado) : <span className="text-sm font-medium">Não precisa</span>}</td>
                          <td className="px-4 py-3">{pct(o.taxaMensal)}</td>
                          <td className="px-4 py-3">{o.banco ?? ""}</td>
                          <td className="px-2 py-3 text-right">
                            {temOutros && (
                              <button type="button" aria-expanded={aberto} onClick={(e) => { e.stopPropagation(); abrir(); }}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-marca hover:bg-gelo">
                                {aberto ? "Fechar" : `${b.opcoes.length} prazos`}
                                <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
                              </button>
                            )}
                          </td>
                        </tr>
                        {aberto && b.opcoes.map((x) => {
                          const ativo = x.prazo === o.prazo;
                          const escolher = () => { setPrazoBen((m) => ({ ...m, [b.chave]: x.prazo })); if (!on) alt(b.chave); };
                          return (
                            <tr key={x.prazo} role="radio" aria-checked={ativo} tabIndex={0} onClick={escolher}
                              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && escolher()}
                              className={cn("cursor-pointer border-b border-borda bg-white text-[13px]", ativo ? "bg-marca/5" : "hover:bg-gelo")}>
                              <td className="px-4 py-2 pl-6">
                                <span className={cn("flex h-4 w-4 items-center justify-center rounded-full border-2", ativo ? "border-marca bg-marca text-white" : "border-borda")}>
                                  {ativo && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                                </span>
                              </td>
                              <td className="px-4 py-2 font-medium text-titulo">{x.prazo} meses</td>
                              <td className="px-4 py-2">{moeda(x.parcela)}</td>
                              <td className="px-4 py-2 font-semibold text-titulo">{moeda(x.valorLiberado)}</td>
                              <td className="px-4 py-2">{pct(x.taxaMensal)}</td>
                              <td className="px-4 py-2">{x.banco ?? ""}</td>
                              <td />
                            </tr>
                          );
                        })}
                      </tbody>
                    );
                  })}
                  <tbody>
                    <tr className="font-bold text-titulo">
                      <td />
                      <td className="px-4 py-3">Total marcado</td>
                      <td className="px-4 py-3">{moeda(comNovo.filter((b) => novosMarcados.has(b.chave)).reduce((t, b) => t + novoDe(b.chave).parcela, 0))}</td>
                      <td className="px-4 py-3 text-base">{moeda(comNovo.filter((b) => novosMarcados.has(b.chave)).reduce((t, b) => t + novoDe(b.chave).valorLiberado, 0))}</td>
                      <td colSpan={3} />
                    </tr>
                  </tbody>
                </table>
                </div>
                <ul className="space-y-2 p-3 md:hidden">
                  {comNovo.map((b) => {
                    const o = novoDe(b.chave);
                    const on = novosMarcados.has(b.chave);
                    const alt = alternar(novosMarcados, setNovosMarcados);
                    const aberto = abertos.has(b.chave);
                    return (
                      <li key={b.chave} className={cn("rounded-xl border bg-white", on ? "border-marca" : "border-borda")}>
                        <div className="flex items-start gap-3 p-3">
                          <input type="checkbox" aria-label={`Novo no ${rotuloBen(b.chave)}`} className="mt-1 h-5 w-5 shrink-0 accent-marca" checked={on} onChange={() => alt(b.chave)} />
                          <div className={cn("min-w-0 flex-1", !on && "opacity-60")}>
                            <p className="text-xs font-bold uppercase tracking-wide text-titulo">{rotuloBen(b.chave)}</p>
                            <p className="text-2xl font-bold text-titulo">{o.cabe ? moeda(o.valorLiberado) : "Não precisa"}</p>
                            <p className="text-sm">{o.prazo}x de {moeda(o.parcela)} · {taxa(o.taxaMensal)}{o.banco ? ` · ${o.banco}` : ""}</p>
                          </div>
                        </div>
                        {b.opcoes.length > 1 && (
                          <button type="button" aria-expanded={aberto} onClick={() => alternar(abertos, setAbertos)(b.chave)}
                            className="flex w-full items-center justify-between border-t border-borda px-3 py-2 text-sm font-semibold text-marca">
                            {aberto ? "Fechar os prazos" : `Ver os ${b.opcoes.length} prazos`}
                            <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
                          </button>
                        )}
                        {aberto && (
                          <div className="space-y-1 border-t border-borda p-2" role="radiogroup" aria-label="Prazos">
                            {b.opcoes.map((x) => {
                              const ativo = x.prazo === o.prazo;
                              return (
                                <button key={x.prazo} type="button" role="radio" aria-checked={ativo}
                                  onClick={() => { setPrazoBen((m) => ({ ...m, [b.chave]: x.prazo })); if (!on) alt(b.chave); }}
                                  className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm", ativo ? "bg-marca/5" : "hover:bg-gelo")}>
                                  <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2", ativo ? "border-marca bg-marca text-white" : "border-borda")}>
                                    {ativo && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                                  </span>
                                  <span className="flex-1">{x.prazo}x de {moeda(x.parcela)}</span>
                                  <span className="font-semibold text-titulo">{moeda(x.valorLiberado)}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                  <li className="flex items-end justify-between px-1 pt-1 font-bold text-titulo">
                    <span className="text-sm">Total marcado</span>
                    <span className="text-lg">{moeda(comNovo.filter((b) => novosMarcados.has(b.chave)).reduce((t, b) => t + novoDe(b.chave).valorLiberado, 0))}</span>
                  </li>
                </ul>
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
                marcarVarios={(ids, on) => setContratosMarcados((m) => { const n = new Set(m); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; })}
                aumento={{ marcado: comAumento, alternar: () => setComAumento((x) => !x) }} />
              <p className="text-xs text-texto/80">Valores de referência da consulta de hoje, sujeitos à análise e à aprovação do banco.</p>
            </div>

            <aside className="space-y-4 md:sticky md:top-6 md:self-start">
              <Card className="space-y-3 border-marca">
                <p className="text-xs font-medium uppercase tracking-wide">Resumo do pedido</p>
                {resumo.length ? (
                  <>
                    <ul className="divide-y divide-borda text-sm">
                      {resumo.filter((r) => r.tipo !== "AUMENTO").map((r) => (
                        <li key={`${r.tipo}-${r.beneficio}`} className="flex items-start justify-between gap-3 py-2">
                          <span>
                            <span className="block font-semibold text-titulo">{r.rotulo}</span>
                            <span className="block text-xs">{r.detalhe}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-titulo">{moeda(r.valor)}</span>
                        </li>
                      ))}
                    </ul>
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
                    {!multi && sel && novosMarcados.has(chaveUnica) && <p className="text-xs">Juros do novo {pct(sel.taxaMensal)} a.m.{sel.banco ? ` · ${sel.banco}` : ""}</p>}
                    <Button className="w-full" onClick={emitir}>Emitir pedido</Button>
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
              <Card className="space-y-3">
                <p className="font-bold text-titulo">Para emitir, tenha em mãos</p>
                <ul className="space-y-3 text-sm">
                  {[
                    [IdCard, "Documento com foto", "RG ou CNH, frente e verso"],
                    [FileText, "Extrato do benefício", "Extrato INSS atualizado"],
                    [Landmark, "Conta para o crédito", "Recebe em conta: o crédito vai nela, conferida pelo extrato. Cartão magnético: banco, agência e conta do titular"],
                    [Smartphone, "Celular do cliente", "Recebe o link de assinatura"],
                  ].map(([Icone, t, d]) => {
                    const I = Icone as typeof IdCard;
                    return (
                      <li key={t as string} className="flex gap-3">
                        <I className="mt-0.5 h-5 w-5 shrink-0 text-marca" />
                        <span><span className="block font-medium text-titulo">{t as string}</span>{d as string}</span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
              <Card className="space-y-2 text-sm">
                <p className="font-bold text-titulo">Depois do pedido</p>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>Nossa equipe valida os documentos</li>
                  <li>O banco envia a proposta</li>
                  <li>O cliente assina pelo celular</li>
                  <li>Valor cai na conta do cliente</li>
                </ol>
              </Card>
            </aside>
          </div>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      <Cabecalho titulo="Simular" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5 md:max-w-2xl md:px-8 md:py-8">
        <div>
          <h1 className="text-xl font-bold text-titulo">Nova simulação</h1>
          <p className="text-sm">Consignado INSS. Informe o CPF do cliente para ver todos os prazos.</p>
        </div>
        <form onSubmit={simular} className="space-y-4" noValidate>
          <Card className="space-y-4">
            <Campo rotulo="CPF do cliente" name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00"
              value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} erro={erros.cpf} />
          </Card>
          {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
          <Button type="submit" className="w-full" carregando={carregando}>Ver prazos</Button>
        </form>
      </main>
    </>
  );
}
