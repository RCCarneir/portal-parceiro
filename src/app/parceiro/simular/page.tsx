"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, IdCard, Landmark, Smartphone } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { BeneficiosAnalisados, PortabilidadeERefin, SemEmprestimoNovo } from "@/components/sem-emprestimo-novo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cpfValido, mascaraCpf, moeda } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";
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
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível simular agora.");
    } finally {
      setCarregando(false);
    }
  }

  function emitir() {
    const ok = linhas.filter((x) => x.cabe);
    const o = ok.find((x) => x.prazo === escolhido) ?? ok[0];
    if (!sim || !o) return;
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    const valor = modo !== "limite" && alvo > 0 ? `&valor=${o.valorLiberado}` : "";
    router.push(`/parceiro/pedido/novo?prazo=${o.prazo}${valor}`);
  }

  function pedirAnalise() {
    if (!sim) return;
    sessionStorage.setItem("portal:simulacao", JSON.stringify(sim));
    router.push("/parceiro/pedido/analise");
  }

  if (sim) {
    const melhor = sim.ofertas[0];
    const cabem = linhas.filter((o) => o.cabe);
    const sel = cabem.find((o) => o.prazo === escolhido) ?? cabem[0];
    const MODOS: [ModoSimulacao, string][] = [["limite", "Limite total"], ["credito", "Valor do crédito"], ["parcela", "Valor da parcela"]];
    const pct = (t?: number | null) => (t != null ? `${t.toFixed(2).replace(".", ",")}%` : "-");
    // juros da tabela do banco; o CET (custo efetivo, com IOF) vai separado
    const taxa = (t?: number | null) => (t != null ? `juros ${pct(t)} a.m.` : "");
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
            }} />
          ) : (
          <div className="grid gap-4 md:grid-cols-[1fr_320px] md:gap-6">
            <div className="space-y-4">
              <BeneficiosAnalisados analise={sim.analise} />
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
                  <p className="text-xl font-bold text-titulo">{moeda(sim.margemDisponivel)}</p>
                  <p className="text-xs">parcela máxima por mês</p>
                </Card>
                <Card className="bg-gelo sm:col-span-2">
                  <p className="text-xs font-medium">Melhor oferta</p>
                  <p className="text-xl font-bold text-titulo">{moeda(melhor.valorLiberado)}</p>
                  <p className="text-xs">{melhor.prazo}x de {moeda(melhor.parcela)} · {taxa(melhor.taxaMensal)}{melhor.banco ? ` · ${melhor.banco}` : ""}</p>
                </Card>
              </div>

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
                      <th className="px-4 py-2">CET a.m.</th>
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
                          <td className="px-4 py-3">{pct(o.cetMensal)}</td>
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
              </>)}
              <PortabilidadeERefin analise={sim.analise} onPedir={pedirAnalise} />
              <p className="text-xs text-texto/80">Valores de referência da consulta de hoje, sujeitos à análise e à aprovação do banco.</p>
            </div>

            <aside className="space-y-4 md:sticky md:top-6 md:self-start">
              {sim.ofertas.length > 0 && (
              <Card className="space-y-3 border-marca">
                <p className="text-xs font-medium uppercase tracking-wide">Empréstimo novo escolhido</p>
                {sel ? (
                  <>
                    <p className="text-2xl font-bold text-titulo">{moeda(sel.valorLiberado)}</p>
                    <p className="text-sm">{sel.prazo}x de {moeda(sel.parcela)}</p>
                    <p className="text-sm">Juros {pct(sel.taxaMensal)} a.m. · CET {pct(sel.cetMensal)} a.m.</p>
                    {sel.banco && <p className="text-sm">Banco: <span className="font-semibold text-titulo">{sel.banco}</span></p>}
                    <Button className="w-full" onClick={emitir}>Emitir pedido</Button>
                  </>
                ) : (
                  <p className="text-sm">Nenhum prazo comporta esse valor. Ajuste o valor ou veja o limite total.</p>
                )}
              </Card>
              )}
              {sim.analise?.portabilidade && (
                <Card className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide">Portabilidade</p>
                  <p className="text-2xl font-bold text-titulo">{moeda(sim.analise.portabilidade.troco)}</p>
                  <p className="text-sm">de troco{sim.analise.portabilidade.banco ? ` · ${sim.analise.portabilidade.banco}` : ""}</p>
                  <Button variante={sim.ofertas.length ? "secundario" : "acao"} className="w-full" onClick={pedirAnalise}>Pedir portabilidade</Button>
                  {sim.ofertas.length > 0 && <p className="text-xs text-texto/80">Pode pedir os dois: o novo e a portabilidade andam em pedidos separados.</p>}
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
