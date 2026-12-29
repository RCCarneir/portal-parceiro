/**
 * COMISSÕES do time (16/12): fechamento do ciclo (26 a 25), cadastros de pessoas e tabelas e "Minha produção".
 * O cálculo é do motor (/api/portal/comissoes); aqui só mostra. Em modo exemplo, dados inventados.
 */
import { MODO_REAL } from "./api";

export type Perfil = "VENDAS" | "BACK" | "SUPERVISAO" | "FINANCEIRO" | "GESTOR" | "PARCEIRO" | "INDICADOR" | "TERCEIRO";
export type TipoLancamento = "PREMIO" | "PCT_PRODUCAO" | "PCT_EMPRESA" | "PCT_PORTA_TROCO" | "PCT_PORTAL" | "PCT_COMISSAO" | "ESTORNO" | "AJUSTE";

export const PERFIS: Record<Perfil, string> = {
  VENDAS: "Vendas", BACK: "Back office", SUPERVISAO: "Supervisão", FINANCEIRO: "Financeiro", GESTOR: "Gestor",
  PARCEIRO: "Parceiro", INDICADOR: "Indicação", TERCEIRO: "Terceiro",
};
export const TIPOS: Record<TipoLancamento, string> = {
  PREMIO: "Premiação", PCT_PRODUCAO: "0,10% da produção", PCT_EMPRESA: "% da produção da empresa",
  PCT_PORTA_TROCO: "0,04% portabilidade", PCT_PORTAL: "0,10% portal/autoatendimento", PCT_COMISSAO: "% da comissão",
  ESTORNO: "Estorno", AJUSTE: "Ajuste",
};
export const PRODUTOS = ["INSS_NOVO", "PORTABILIDADE", "CLT", "FGTS", "SERVIDOR", "CARTAO", "CREDITO_PESSOAL"] as const;

export interface Lancamento { tipo: TipoLancamento; valor: number; regra: string }
export interface Contrato {
  id: string; origem: "PANORAMA" | "MOTOR" | null; canal: "TIME" | "PORTAL" | "AUTO"; pessoa: string; tabela: string;
  prazo: number; valor: number; pago_em: string; produto: string; comissao_recebida: boolean | null; lancamentos: Lancamento[];
}
export interface ResumoPessoa {
  pessoa: string; perfil: Perfil | null; ativo?: boolean | null; cadastrada?: boolean; contratos?: number; producao?: number;
  por_tipo: Partial<Record<TipoLancamento, number>>; total: number;
}
export interface Ciclo {
  inicio: string; fim: string; status: "ABERTO" | "FECHADO"; producao_empresa: number; total?: number;
  fechado_por?: string; fechado_em?: string; pessoas: ResumoPessoa[]; pendencias?: string[]; contratos?: Contrato[];
  sem_comissao_recebida?: number;
}
export interface MinhaProducao {
  inicio: string; fim: string; status: "ABERTO" | "FECHADO"; pessoa: string; perfil: Perfil; producao: number;
  producao_empresa: number | null; total: number; contratos: Contrato[]; sobre_o_ciclo: Lancamento[];
}
export interface Pessoa { id: number; nome_panorama: string; perfil: Perfil; usuario_id: number | null; ativo: number; usuario_nome?: string; usuario_email?: string }
export interface Grupo { grupo: string; nome: string; prazos: number[] | null; faixas: { de: number; ate: number | null; premio: number }[] }
export interface TabelaCadastrada {
  nome_tabela: string; prazo: number; produto: string; grupo_premio: string; porta_troco_especial: number;
  pct_banco: number | null; pct_parceiro: number | null; pct_indicacao: number | null; atualizado_por?: string;
}
export interface TabelaNova { nome_tabela: string; prazo: number; contratos_no_ciclo: number; sugestao: { produto: string; grupo: string; porta_troco_especial: boolean } }
export interface Tabelas { cadastradas: TabelaCadastrada[]; sem_cadastro: TabelaNova[]; grupos: Grupo[] }
export interface Eu { perfil: Perfil | null; pessoa: string | null; pode_fechar: boolean; ciclo_atual: [string, string] }

/** "2026-12" = ciclo de 26/11 a 25/12. */
export function refDe(d = new Date()): string {
  const x = new Date(d); if (x.getDate() >= 26) x.setMonth(x.getMonth() + 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
}
export function refAnterior(ref: string, n = 1): string {
  const [a, m] = ref.split("-").map(Number); const d = new Date(a, m - 1 - n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export const nomeCiclo = (ref: string) => {
  const [a, m] = ref.split("-").map(Number);
  const fim = new Date(a, m - 1, 25), ini = new Date(a, m - 2, 26);
  const f = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${f(ini)} a ${f(fim)}/${a}`;
};

/** Lista para conferir na planilha (CSV com ; e vírgula decimal, abre direto no Excel). */
export function csvContratos(cs: Contrato[]): string {
  const n = (v: number) => v.toFixed(2).replace(".", ",");
  const linhas = [["pago em", "pessoa", "tabela", "prazo", "valor", "canal", "comissão recebida", "tipo", "valor lançado", "regra"]];
  for (const c of cs) {
    const ls = c.lancamentos.length ? c.lancamentos : [{ tipo: "" as TipoLancamento, valor: 0, regra: "sem lançamento" }];
    for (const l of ls) linhas.push([c.pago_em, c.pessoa, c.tabela, String(c.prazo), n(c.valor), c.canal,
      c.comissao_recebida == null ? "" : c.comissao_recebida ? "sim" : "não", l.tipo ? TIPOS[l.tipo] : "", n(l.valor), l.regra]);
  }
  return "﻿" + linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
}
export function baixar(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
}

// ------------------------------------------------------------------ exemplo (dados inventados)
const espera = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const TABS: [string, number, number, string][] = [
  ["NBC INSS NOVO NORMAL > TKT 3", 108, 25000, "NBC_108"], ["BRB INCONTA > INSS NOVO > DIGITAL", 36, 7000, "SEM_PREMIO"],
  ["NOSSA FINTECH INSS > PORT + REFIN - 1,85%", 108, 18000, "SEM_PREMIO"], ["DAYCOVAL INSS NORMAL > DIGITAL", 108, 12000, "FAIXA_GERAL"],
  ["PARANA BANCO INSS > NOVO 033104 > PMT 400", 108, 31000, "PARANA_PMT400"], ["FACTA INSS NOVO > SMART 2 > 5000,01", 108, 8000, "FACTA_SMART2_108"],
];
const PESSOAS_EX: [string, Perfil][] = [["ELLEN.SANTOS", "VENDAS"], ["milene.carvalho", "VENDAS"], ["maiara.gularte", "BACK"], ["SHEILA.OGRODOVSKI", "SUPERVISAO"]];
let pessoasEx: Pessoa[] = [...PESSOAS_EX, ["ROBSON.CARNEIRO", "GESTOR"] as [string, Perfil], ["MARA", "FINANCEIRO"] as [string, Perfil]]
  .map(([n, p], i) => ({ id: i + 1, nome_panorama: n, perfil: p, usuario_id: i === 0 ? 1 : null, ativo: 1 }));
const tabelasEx: TabelaCadastrada[] = [];
let fechadoEx = false;

function contratosEx(): Contrato[] {
  const out: Contrato[] = [];
  for (let i = 0; i < 26; i++) {
    const [tab, prazo, base, grupo] = TABS[i % TABS.length];
    const pessoa = PESSOAS_EX[i % 3][0];
    const valor = Math.round(base * (0.7 + ((i * 37) % 10) / 10));
    const ls: Lancamento[] = [];
    if (pessoa !== "maiara.gularte" && grupo !== "SEM_PREMIO" && valor >= 5000) {
      const p = grupo === "NBC_108" ? (valor >= 20000 ? 20 : 7.5) : grupo === "PARANA_PMT400" ? 21 : grupo === "FAIXA_GERAL" ? 2.5 : 4;
      ls.push({ tipo: "PREMIO", valor: p, regra: `${grupo.replace(/_/g, " ")}, ${prazo}x, faixa ${Math.floor(valor / 5000) * 5} mil` });
    }
    if (tab.includes("1,85%") && pessoa !== "maiara.gularte") ls.push({ tipo: "PCT_PORTA_TROCO", valor: +(valor * 0.0004).toFixed(2), regra: "portabilidade com troco Nossa Fintech 1,85%: 0,04%" });
    out.push({ id: `E${1000 + i}`, origem: "PANORAMA", canal: "TIME", pessoa, tabela: tab, prazo, valor,
      pago_em: `2026-12-${String(1 + (i % 15)).padStart(2, "0")}`, produto: tab.includes("PORT") ? "PORTABILIDADE" : "INSS_NOVO",
      comissao_recebida: i % 5 !== 0, lancamentos: ls });
  }
  return out;
}
function cicloEx(ref: string): Ciclo {
  const cs = contratosEx();
  const prod: Record<string, number> = {};
  cs.forEach((c) => { prod[c.pessoa] = (prod[c.pessoa] ?? 0) + c.valor; });
  const empresa = Object.values(prod).reduce((a, b) => a + b, 0);
  const pessoas: ResumoPessoa[] = PESSOAS_EX.map(([n, perfil]) => {
    const por: Partial<Record<TipoLancamento, number>> = {};
    cs.filter((c) => c.pessoa === n).flatMap((c) => c.lancamentos).forEach((l) => { por[l.tipo] = +((por[l.tipo] ?? 0) + l.valor).toFixed(2); });
    if (perfil === "VENDAS" && (prod[n] ?? 0) >= 200000) por.PCT_PRODUCAO = +((prod[n] * 0.001) * Math.min(1, prod[n] / 250000)).toFixed(2);
    if (perfil === "BACK" && empresa >= 800000) por.PCT_EMPRESA = +(empresa * 0.0005 * Math.min(1, empresa / 1e6)).toFixed(2);
    const total = +Object.values(por).reduce((a, b) => a + (b ?? 0), 0).toFixed(2);
    return { pessoa: n, perfil, ativo: true, cadastrada: true, contratos: cs.filter((c) => c.pessoa === n).length, producao: prod[n] ?? 0, por_tipo: por, total };
  });
  return { inicio: "2026-11-26", fim: "2026-12-25", status: fechadoEx && ref !== refDe() ? "FECHADO" : "ABERTO", producao_empresa: empresa,
    total: +pessoas.reduce((a, p) => a + p.total, 0).toFixed(2), pessoas, contratos: cs, sem_comissao_recebida: cs.filter((c) => !c.comissao_recebida).length,
    pendencias: TABS.filter(([t]) => !tabelasEx.some((x) => x.nome_tabela === t)).map(([t, p, , g]) => `tabela sem cadastro (usei a sugestão ${g}): ${t} ${p}x`) };
}
const GRUPOS_EX: Grupo[] = [
  { grupo: "NBC_108", nome: "NBC 108x", prazos: [108], faixas: [{ de: 5000, ate: 10000, premio: 5 }, { de: 10000, ate: 15000, premio: 7.5 }, { de: 15000, ate: 20000, premio: 10 }, { de: 20000, ate: 25000, premio: 20 }] },
  { grupo: "FAIXA_GERAL", nome: "Faixa geral (acima de 60x)", prazos: null, faixas: [{ de: 10000, ate: 15000, premio: 2.5 }, { de: 15000, ate: 20000, premio: 5 }] },
  { grupo: "PARANA_PMT400", nome: "Paraná PMT > 400", prazos: [96, 108], faixas: [{ de: 15000, ate: 20000, premio: 8 }, { de: 20000, ate: 25000, premio: 14 }] },
  { grupo: "FACTA_SMART2_108", nome: "Facta Smart 2 108x (> 5.000,01)", prazos: [108], faixas: [{ de: 5000, ate: 10000, premio: 4 }] },
  { grupo: "SEM_PREMIO", nome: "Não paga premiação", prazos: null, faixas: [] },
];

const exemplo = {
  async eu(): Promise<Eu> { await espera(100); return { perfil: "GESTOR", pessoa: "ROBSON.CARNEIRO", pode_fechar: true, ciclo_atual: ["2026-11-26", "2026-12-25"] }; },
  async ciclo(ref: string): Promise<Ciclo> { await espera(); return cicloEx(ref); },
  async minha(ref: string): Promise<MinhaProducao> {
    await espera(); const c = cicloEx(ref); const eu = c.pessoas[0]; const meus = (c.contratos ?? []).filter((x) => x.pessoa === eu.pessoa);
    return { inicio: c.inicio, fim: c.fim, status: c.status, pessoa: eu.pessoa, perfil: "VENDAS", producao: eu.producao ?? 0, producao_empresa: null,
      total: eu.total, contratos: meus, sobre_o_ciclo: eu.por_tipo.PCT_PRODUCAO ? [{ tipo: "PCT_PRODUCAO", valor: eu.por_tipo.PCT_PRODUCAO, regra: `VENDAS: 0,10% sobre ${eu.producao}` }] : [] };
  },
  async pessoas(): Promise<{ pessoas: Pessoa[]; perfis: Perfil[] }> { await espera(); return { pessoas: pessoasEx.map((p) => ({ ...p })), perfis: Object.keys(PERFIS) as Perfil[] }; },
  async salvarPessoa(p: { nome_panorama: string; perfil: Perfil; usuario_id?: number | null; ativo: boolean }) {
    await espera(150);
    const i = pessoasEx.findIndex((x) => x.nome_panorama === p.nome_panorama);
    const novo: Pessoa = { id: i >= 0 ? pessoasEx[i].id : pessoasEx.length + 1, nome_panorama: p.nome_panorama, perfil: p.perfil, usuario_id: p.usuario_id ?? null, ativo: p.ativo ? 1 : 0 };
    pessoasEx = i >= 0 ? pessoasEx.map((x, k) => (k === i ? novo : x)) : [...pessoasEx, novo];
    return { ok: true };
  },
  async tabelas(_ref: string): Promise<Tabelas> {
    await espera();
    return { cadastradas: tabelasEx.map((t) => ({ ...t })), grupos: GRUPOS_EX,
      sem_cadastro: TABS.filter(([t]) => !tabelasEx.some((x) => x.nome_tabela === t)).map(([t, p, , g], i) => ({ nome_tabela: t, prazo: p, contratos_no_ciclo: 6 - i,
        sugestao: { produto: t.includes("PORT") ? "PORTABILIDADE" : "INSS_NOVO", grupo: g, porta_troco_especial: t.includes("1,85%") } })) };
  },
  async salvarTabela(t: Omit<TabelaCadastrada, "porta_troco_especial"> & { porta_troco_especial: boolean }) {
    await espera(150);
    const novo = { ...t, porta_troco_especial: t.porta_troco_especial ? 1 : 0, atualizado_por: "Você" };
    const i = tabelasEx.findIndex((x) => x.nome_tabela === t.nome_tabela && x.prazo === t.prazo);
    if (i >= 0) tabelasEx[i] = novo; else tabelasEx.push(novo);
    return { ok: true };
  },
  async fechar(_ref: string) { await espera(400); fechadoEx = true; return { ok: true }; },
};

async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`/api/portal/comissoes${caminho}`, {
    method: corpo !== undefined ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
    headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    let det = ""; try { const j = await r.json(); det = typeof j.detail === "string" ? j.detail : j.detail?.erro ?? ""; } catch { /* sem corpo */ }
    throw new Error(MENSAGENS[det] ?? "Não foi possível concluir agora.");
  }
  return (await r.json()) as T;
}
const MENSAGENS: Record<string, string> = {
  somente_financeiro: "Só o financeiro e o gestor veem o fechamento.",
  sem_perfil_de_comissao: "Seu usuário ainda não está ligado a um perfil de comissão. Fale com o financeiro.",
  ciclo_ja_fechado: "Este ciclo já foi fechado.",
  ciclo_ainda_nao_terminou: "O ciclo ainda não terminou (fecha depois do dia 25).",
  pessoa_sem_cadastro: "Há pessoas com lançamento sem cadastro. Cadastre na aba Pessoas antes de fechar.",
  dados_invalidos: "Confira os dados.",
};

const real: typeof exemplo = {
  eu: () => chamar("/eu"),
  ciclo: (ref) => chamar(`/ciclo?ref=${ref}`),
  minha: (ref) => chamar(`/minha?ref=${ref}`),
  pessoas: () => chamar("/pessoas"),
  salvarPessoa: (p) => chamar("/pessoas", p),
  tabelas: (ref) => chamar(`/tabelas?ref=${ref}`),
  salvarTabela: (t) => chamar("/tabelas", t),
  fechar: (ref) => chamar(`/ciclo/fechar?ref=${ref}`, {}),
};

export const apiComissoes = MODO_REAL ? real : exemplo;
