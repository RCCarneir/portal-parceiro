"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Download, Lock, Plus } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { SeletorCiclo } from "@/components/seletor-ciclo";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import {
  apiComissoes, baixar, csvContratos, nomeCiclo, PERFIS, PRODUTOS, refDe, TIPOS,
  type Ciclo, type Grupo, type Perfil, type Pessoa, type Tabelas, type TipoLancamento,
} from "@/lib/comissoes";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

const COLUNAS: TipoLancamento[] = ["PREMIO", "PCT_PRODUCAO", "PCT_EMPRESA", "PCT_PORTA_TROCO", "PCT_PORTAL", "ESTORNO"];

/** Fechamento: resumo por pessoa, contratos de cada um, pendências e o botão de fechar. */
function Fechamento({ ref_ }: { ref_: string }) {
  const [c, setC] = useState<Ciclo>();
  const [erro, setErro] = useState("");
  const [aberta, setAberta] = useState<string>();
  const [confirmar, setConfirmar] = useState(false);
  const [fechando, setFechando] = useState(false);
  const carregar = () => { setErro(""); setC(undefined); apiComissoes.ciclo(ref_).then(setC).catch((e: Error) => setErro(e.message)); };
  useEffect(carregar, [ref_]);
  const colunas = useMemo(() => COLUNAS.filter((t) => c?.pessoas.some((p) => p.por_tipo[t])), [c]);
  const terminou = c ? new Date(`${c.fim}T23:59:59`) < new Date() : false;

  if (erro) return <Card><p className="text-sm text-erro">{erro}</p></Card>;
  if (!c) return <p className="text-sm">Calculando o ciclo…</p>;
  const fechar = () => {
    setFechando(true);
    apiComissoes.fechar(ref_).then(() => { setConfirmar(false); carregar(); }).catch((e: Error) => setErro(e.message)).finally(() => setFechando(false));
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><p className="text-xs uppercase text-texto/70">Produção da empresa</p><p className="text-2xl font-bold text-titulo">{moeda(c.producao_empresa)}</p>
          <p className="text-xs">{c.contratos ? `${c.contratos.length} contratos pagos` : "ciclo fechado"}</p></Card>
        <Card><p className="text-xs uppercase text-texto/70">A pagar ao time</p>
          <p className="text-2xl font-bold text-marca">{moeda(c.total ?? c.pessoas.reduce((a, p) => a + p.total, 0))}</p></Card>
        <Card className={c.status === "FECHADO" ? "border-sucesso" : ""}>
          <p className="text-xs uppercase text-texto/70">Situação</p>
          {c.status === "FECHADO" ? (
            <p className="flex items-center gap-1.5 text-lg font-bold text-sucesso-texto"><Lock className="h-4 w-4" /> Fechado</p>
          ) : <p className="text-lg font-bold text-titulo">Aberto (prévia)</p>}
          <p className="text-xs">{c.status === "FECHADO" ? `por ${c.fechado_por ?? "—"}` : c.sem_comissao_recebida ? `${c.sem_comissao_recebida} contratos sem comissão recebida no Panorama` : "todos com comissão recebida"}</p>
        </Card>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-bloco text-left text-xs uppercase text-texto/80">
            <tr>
              <th className="px-3 py-2">Pessoa</th><th className="px-3 py-2">Perfil</th>
              {c.status === "ABERTO" && <><th className="px-3 py-2 text-right">Contratos</th><th className="px-3 py-2 text-right">Produção</th></>}
              {colunas.map((t) => <th key={t} className="px-3 py-2 text-right">{TIPOS[t]}</th>)}
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {c.pessoas.map((p) => {
              const meus = (c.contratos ?? []).filter((x) => x.pessoa === p.pessoa);
              return (
                <Fragment key={p.pessoa}>
                  <tr className="border-t border-borda">
                    <td className="px-3 py-2">
                      <button type="button" disabled={!meus.length} onClick={() => setAberta(aberta === p.pessoa ? undefined : p.pessoa)}
                        className="inline-flex items-center gap-1 font-semibold text-titulo disabled:cursor-default">
                        {meus.length > 0 && (aberta === p.pessoa ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />)}
                        {p.pessoa}
                      </button>
                    </td>
                    <td className="px-3 py-2">{p.perfil ? PERFIS[p.perfil] : <span className="text-erro">sem cadastro</span>}{p.ativo === false && " (inativo)"}</td>
                    {c.status === "ABERTO" && <><td className="px-3 py-2 text-right">{p.contratos}</td><td className="px-3 py-2 text-right">{moeda(p.producao ?? 0)}</td></>}
                    {colunas.map((t) => <td key={t} className={cn("px-3 py-2 text-right", (p.por_tipo[t] ?? 0) < 0 && "text-erro")}>{p.por_tipo[t] ? moeda(p.por_tipo[t]!) : "—"}</td>)}
                    <td className="px-3 py-2 text-right font-bold text-titulo">{moeda(p.total)}</td>
                  </tr>
                  {aberta === p.pessoa && (
                    <tr className="bg-gelo/40"><td colSpan={4 + colunas.length + 1} className="px-3 py-2">
                      <div className="divide-y divide-borda">
                        {meus.map((x) => (
                          <div key={x.id} className="flex items-start justify-between gap-3 py-1.5 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-titulo">{x.tabela} · {x.prazo}x · {moeda(x.valor)}</p>
                              <p>Pago {x.pago_em.split("-").reverse().join("/")}{x.comissao_recebida === false && " · comissão ainda não recebida"}
                                {x.lancamentos.map((l) => ` · ${TIPOS[l.tipo]}: ${l.regra}`).join("")}</p>
                            </div>
                            <b className="whitespace-nowrap">{moeda(x.lancamentos.reduce((a, l) => a + l.valor, 0))}</b>
                          </div>
                        ))}
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </Card>

      {!!c.pendencias?.length && (
        <Card className="space-y-1 border-destaque">
          <CardTitle className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-alerta-texto" /> Para conferir antes de fechar ({c.pendencias.length})</CardTitle>
          <p className="text-xs">Tabelas sem cadastro usam o grupo sugerido. Confirme na aba Tabelas.</p>
          <ul className="max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs">{c.pendencias.map((x) => <li key={x}>{x}</li>)}</ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {c.contratos && (
          <button type="button" onClick={() => baixar(`fechamento-${ref_}.csv`, csvContratos(c.contratos!))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-borda bg-white px-3 py-2 text-sm font-semibold text-marca hover:bg-gelo">
            <Download className="h-4 w-4" /> Baixar contratos (planilha)
          </button>
        )}
        {c.status === "ABERTO" && (terminou ? (
          confirmar ? (
            <span className="flex flex-wrap items-center gap-2 rounded-xl border border-destaque bg-destaque-suave px-3 py-2 text-sm">
              Fechar o ciclo {nomeCiclo(ref_)}? Depois de fechado não muda mais.
              <Button onClick={fechar} disabled={fechando}>{fechando ? "Fechando…" : "Sim, fechar"}</Button>
              <button type="button" onClick={() => setConfirmar(false)} className="font-semibold text-marca">Cancelar</button>
            </span>
          ) : <Button onClick={() => setConfirmar(true)}><Lock className="mr-1.5 h-4 w-4" /> Fechar o ciclo</Button>
        ) : <p className="text-xs text-texto/70">O ciclo fecha depois do dia 25. Até lá os números são prévia.</p>)}
      </div>
    </div>
  );
}

function rotuloGrupo(grupos: Grupo[], g: string) { return grupos.find((x) => x.grupo === g)?.nome ?? g; }

/** Tabelas: as que apareceram no ciclo sem cadastro (com sugestão) e as já conferidas. */
function TabelasAba({ ref_ }: { ref_: string }) {
  const [t, setT] = useState<Tabelas>();
  const [erro, setErro] = useState("");
  const [escolha, setEscolha] = useState<Record<string, { grupo: string; produto: string; porta: boolean }>>({});
  const carregar = () => apiComissoes.tabelas(ref_).then(setT).catch((e: Error) => setErro(e.message));
  useEffect(() => { carregar(); }, [ref_]); // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <Card><p className="text-sm text-erro">{erro}</p></Card>;
  if (!t) return <p className="text-sm">Carregando…</p>;
  const chave = (n: string, p: number) => `${n}|${p}`;
  const salvar = (nome: string, prazo: number, grupo: string, produto: string, porta: boolean) =>
    apiComissoes.salvarTabela({ nome_tabela: nome, prazo, produto, grupo_premio: grupo, porta_troco_especial: porta, pct_banco: null, pct_parceiro: null, pct_indicacao: null })
      .then(carregar).catch((e: Error) => setErro(e.message));
  const seletor = (k: string, base: { grupo: string; produto: string; porta: boolean }) => {
    const v = escolha[k] ?? base;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <select value={v.produto} onChange={(e) => setEscolha({ ...escolha, [k]: { ...v, produto: e.target.value } })} className="h-9 rounded-lg border border-borda bg-white px-2 text-xs">
          {PRODUTOS.map((p) => <option key={p} value={p}>{p.replace("_", " ").toLowerCase()}</option>)}
        </select>
        <select value={v.grupo} onChange={(e) => setEscolha({ ...escolha, [k]: { ...v, grupo: e.target.value } })} className="h-9 max-w-64 rounded-lg border border-borda bg-white px-2 text-xs">
          {t.grupos.map((g) => <option key={g.grupo} value={g.grupo}>{g.nome}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={v.porta} onChange={(e) => setEscolha({ ...escolha, [k]: { ...v, porta: e.target.checked } })} /> 0,04% porta</label>
      </div>
    );
  };
  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <CardTitle>Apareceram no ciclo e ainda não foram conferidas ({t.sem_cadastro.length})</CardTitle>
        <p className="text-xs">O sistema sugere o produto e o grupo de premiação pelo nome da tabela. Confira e confirme.</p>
        {t.sem_cadastro.length === 0 && <p className="text-sm">Tudo conferido.</p>}
        <div className="divide-y divide-borda">
          {t.sem_cadastro.map((x) => {
            const k = chave(x.nome_tabela, x.prazo);
            const base = { grupo: x.sugestao.grupo, produto: x.sugestao.produto, porta: x.sugestao.porta_troco_especial };
            const v = escolha[k] ?? base;
            return (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0"><p className="font-semibold text-titulo">{x.nome_tabela} · {x.prazo}x</p>
                  <p className="text-xs">{x.contratos_no_ciclo} contratos no ciclo · sugestão: {rotuloGrupo(t.grupos, x.sugestao.grupo)}</p></div>
                <div className="flex items-center gap-2">
                  {seletor(k, base)}
                  <button type="button" onClick={() => salvar(x.nome_tabela, x.prazo, v.grupo, v.produto, v.porta)}
                    className="inline-flex items-center gap-1 rounded-lg bg-marca px-2.5 py-1.5 text-xs font-semibold text-white"><Check className="h-3.5 w-3.5" /> Confirmar</button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="space-y-2">
        <CardTitle>Conferidas ({t.cadastradas.length})</CardTitle>
        <div className="divide-y divide-borda">
          {t.cadastradas.map((x) => {
            const k = chave(x.nome_tabela, x.prazo);
            const base = { grupo: x.grupo_premio, produto: x.produto, porta: !!x.porta_troco_especial };
            const v = escolha[k] ?? base;
            const mudou = v.grupo !== base.grupo || v.produto !== base.produto || v.porta !== base.porta;
            return (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0"><p className="font-semibold text-titulo">{x.nome_tabela}{x.prazo ? ` · ${x.prazo}x` : ""}</p>
                  <p className="text-xs">{rotuloGrupo(t.grupos, x.grupo_premio)}{x.atualizado_por ? ` · por ${x.atualizado_por}` : ""}</p></div>
                <div className="flex items-center gap-2">
                  {seletor(k, base)}
                  {mudou && <button type="button" onClick={() => salvar(x.nome_tabela, x.prazo, v.grupo, v.produto, v.porta)}
                    className="rounded-lg bg-marca px-2.5 py-1.5 text-xs font-semibold text-white">Salvar</button>}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="space-y-2">
        <CardTitle>Grupos de premiação (da planilha de 02/12)</CardTitle>
        <div className="grid gap-2 md:grid-cols-2">
          {t.grupos.filter((g) => g.faixas.length).map((g) => (
            <div key={g.grupo} className="rounded-lg border border-borda p-2 text-xs">
              <p className="font-semibold text-titulo">{g.nome}{g.prazos ? ` · ${g.prazos.join(" e ")}x` : ""}</p>
              <p>{g.faixas.map((f) => `${f.de / 1000}${f.ate ? `–${f.ate / 1000}` : "+"} mil: ${moeda(f.premio)}`).join(" · ")}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Pessoas: liga o nome do Panorama ao perfil (e ao usuário do portal, para a Minha produção). */
function PessoasAba() {
  const [ps, setPs] = useState<Pessoa[]>();
  const [erro, setErro] = useState("");
  const [nova, setNova] = useState({ nome: "", perfil: "VENDAS" as Perfil, usuario: "" });
  const carregar = () => apiComissoes.pessoas().then((r) => setPs(r.pessoas)).catch((e: Error) => setErro(e.message));
  useEffect(() => { carregar(); }, []);
  const salvar = (p: { nome_panorama: string; perfil: Perfil; usuario_id: number | null; ativo: boolean }) =>
    apiComissoes.salvarPessoa(p).then(carregar).catch((e: Error) => setErro(e.message));
  if (!ps) return <p className="text-sm">{erro || "Carregando…"}</p>;
  return (
    <Card className="space-y-3">
      <CardTitle>Pessoas e perfis</CardTitle>
      {erro && <p className="text-sm text-erro">{erro}</p>}
      <p className="text-xs">O nome é como aparece no Panorama. O usuário do portal (número) libera a tela Minha produção para a pessoa.</p>
      <div className="divide-y divide-borda">
        {ps.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div><p className={cn("font-semibold", p.ativo ? "text-titulo" : "text-texto/50 line-through")}>{p.nome_panorama}</p>
              <p className="text-xs">{p.usuario_id ? `usuário ${p.usuario_id}${p.usuario_nome ? ` · ${p.usuario_nome}` : ""}` : "sem usuário no portal"}</p></div>
            <div className="flex items-center gap-2">
              <select value={p.perfil} onChange={(e) => salvar({ nome_panorama: p.nome_panorama, perfil: e.target.value as Perfil, usuario_id: p.usuario_id, ativo: !!p.ativo })}
                className="h-9 rounded-lg border border-borda bg-white px-2 text-xs">
                {Object.entries(PERFIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input defaultValue={p.usuario_id ?? ""} placeholder="usuário" inputMode="numeric" aria-label="Número do usuário no portal"
                onBlur={(e) => { const u = Number(e.target.value) || null; if (u !== p.usuario_id) salvar({ nome_panorama: p.nome_panorama, perfil: p.perfil, usuario_id: u, ativo: !!p.ativo }); }}
                className="h-9 w-20 rounded-lg border border-borda px-2 text-xs" />
              <button type="button" onClick={() => salvar({ nome_panorama: p.nome_panorama, perfil: p.perfil, usuario_id: p.usuario_id, ativo: !p.ativo })}
                className="text-xs font-semibold text-marca">{p.ativo ? "Inativar" : "Reativar"}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-borda pt-3">
        <input value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} placeholder="Nome no Panorama" className="h-9 rounded-lg border border-borda px-2 text-sm" />
        <select value={nova.perfil} onChange={(e) => setNova({ ...nova, perfil: e.target.value as Perfil })} className="h-9 rounded-lg border border-borda bg-white px-2 text-sm">
          {Object.entries(PERFIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input value={nova.usuario} onChange={(e) => setNova({ ...nova, usuario: e.target.value.replace(/\D/g, "") })} placeholder="usuário (opcional)" className="h-9 w-36 rounded-lg border border-borda px-2 text-sm" />
        <Button disabled={!nova.nome.trim()} onClick={() => salvar({ nome_panorama: nova.nome.trim(), perfil: nova.perfil, usuario_id: Number(nova.usuario) || null, ativo: true })
          .then(() => setNova({ nome: "", perfil: "VENDAS", usuario: "" }))}><Plus className="mr-1 h-4 w-4" /> Adicionar</Button>
      </div>
    </Card>
  );
}

export default function ComissoesPage() {
  const [ref_, setRef] = useState(refDe());
  const [aba, setAba] = useState<"fechamento" | "tabelas" | "pessoas">("fechamento");
  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Comissões" />
      <main className="mx-auto max-w-6xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-xl border border-borda bg-white p-1 text-sm">
            {([["fechamento", "Fechamento"], ["tabelas", "Tabelas"], ["pessoas", "Pessoas"]] as const).map(([v, r]) => (
              <button key={v} type="button" onClick={() => setAba(v)}
                className={cn("rounded-lg px-3 py-1.5 font-semibold", aba === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>{r}</button>
            ))}
          </div>
          {aba !== "pessoas" && <SeletorCiclo ref_={ref_} mudar={setRef} />}
        </div>
        {aba === "fechamento" && <Fechamento ref_={ref_} />}
        {aba === "tabelas" && <TabelasAba ref_={ref_} />}
        {aba === "pessoas" && <PessoasAba />}
      </main>
    </div>
  );
}
