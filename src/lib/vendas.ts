/**
 * Painel do vendedor (16/12) — fase 1, só leitura: conversas do WhatsApp sem resposta há mais de X minutos,
 * com o que a LLM já captou, e "Novo atendimento" para cliente que chegou fora do sistema.
 * Nada é enviado ao cliente daqui: a resposta continua na Lansip até a fila ser confiável.
 */
import { MODO_REAL } from "./api";
import type { EventoFicha } from "./mesa";

export interface ItemVenda {
  chave: string;            // telefone (chave da Lansip)
  canal: string;
  nome: string;
  cpf: string;
  esperaH: number;
  desde: string;
  ultima: string;
  captura: string | null;
  capturaRotulo: string;
  prioridade: number;
  produto: string;
  valorDesejado: number | null;
  prazoDesejado?: number | null;
  posse: string;
  ultimaPergunta: string;
  oportunidadeId?: number | null;
  naEsteira: string | null;
}

export interface FilaVendas { itens: ItemVenda[]; minutos: number; agora?: string }

/** Kanban (16/12): tudo o que passa pelo atendimento, WhatsApp da Lansip e LP/follow. */
export type ColunaKanban = "ENTROU" | "QUALIFICANDO" | "EXTRATO" | "DOCUMENTOS" | "PEDIDO";
export type PosseTipo = "TIME" | "LLM" | "CHATFLOW" | "SEM";
export interface CardKanban {
  chave: string;              // telefone (chave da Lansip) ou "op<id>" para LP sem telefone
  telefone: string;
  nome: string;
  cpf: string;
  canal: string;
  ticket: string | null;
  ticketStatus: string;
  atendenteId: string | null;
  posse: string;
  responsavel: string;
  posseTipo: PosseTipo;
  coluna: ColunaKanban;
  etiquetas: string[];
  manuais: string[];
  ultima: string;
  ultimaEm: string | null;
  ultimaDirecao: string;
  semRespostaMin: number | null;
  oportunidadeId: number | null;
  naEsteira: string | null;
  captura: string | null;
  produto: string;
}
export interface Kanban {
  colunas: { id: ColunaKanban; nome: string }[];
  itens: CardKanban[];
  total: number;
  dias: number;
  minutos: number;
  equipe: string[];
  agora?: string;
  atendentesSemNome: string[];
}

const espera = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const ha = (min: number) => new Date(Date.now() - min * 60e3).toISOString();
const ex: ItemVenda[] = [
  { chave: "2799990001", canal: "LP_6805", nome: "José da Silva", cpf: "39053344705", esperaH: 2.4, desde: ha(144), ultima: "Quero falar com alguém sobre o empréstimo, pode me ligar?",
    captura: "DESVIADO_HUMANO", capturaRotulo: "Pediu atendimento humano", prioridade: 0, produto: "INSS", valorDesejado: 8000, posse: "HUMANO", ultimaPergunta: "Qual o valor que você precisa?", naEsteira: null },
  { chave: "2799990002", canal: "CAMP_6500", nome: "Maria", cpf: "", esperaH: 0.9, desde: ha(54), ultima: "quanto consigo?",
    captura: "AGUARDANDO_CPF", capturaRotulo: "Aguardando CPF", prioridade: 2, produto: "", valorDesejado: null, posse: "ATLAS", ultimaPergunta: "Me informa seu CPF?", naEsteira: null },
  { chave: "2799990006", canal: "RECEPTIVO_6597", nome: "Raquel Souza Lima", cpf: "11144477735", esperaH: 5.2, desde: ha(312), ultima: "Mandei o extrato ontem, e agora?",
    captura: "PROMOVIDO", capturaRotulo: "Já virou oportunidade", prioridade: 3, produto: "INSS", valorDesejado: 12000, posse: "CHATFLOW", ultimaPergunta: "", naEsteira: "Assinatura" },
  { chave: "2799990005", canal: "CAMP_6622", nome: "Luiz", cpf: "", esperaH: 1.1, desde: ha(66), ultima: "tenho interesse",
    captura: "EM_CAPTURA", capturaRotulo: "Em captura pela LLM", prioridade: 4, produto: "", valorDesejado: null, posse: "ATLAS", ultimaPergunta: "Você é aposentado ou pensionista?", naEsteira: null },
  { chave: "2799990007", canal: "HUMANO_2686", nome: "Berenice Alves", cpf: "52998224725", esperaH: 0.6, desde: ha(36), ultima: "[áudio]",
    captura: null, capturaRotulo: "Sem captura", prioridade: 7, produto: "", valorDesejado: null, posse: "", ultimaPergunta: "", naEsteira: null },
];

const COLS: Kanban["colunas"] = [{ id: "ENTROU", nome: "Entrou" }, { id: "QUALIFICANDO", nome: "Qualificando" },
  { id: "EXTRATO", nome: "Extrato solicitado" }, { id: "DOCUMENTOS", nome: "Documentos" }, { id: "PEDIDO", nome: "Pedido" }];
const base: Pick<CardKanban, "ticket" | "ticketStatus" | "atendenteId" | "posse" | "manuais" | "ultimaDirecao" | "semRespostaMin" | "oportunidadeId" | "naEsteira" | "captura" | "produto" | "cpf"> = {
  ticket: null, ticketStatus: "", atendenteId: null, posse: "", manuais: [], ultimaDirecao: "OUT", semRespostaMin: null,
  oportunidadeId: null, naEsteira: null, captura: null, produto: "INSS", cpf: "" };
let exKanban: CardKanban[] = [
  { ...base, chave: "2799990001", telefone: "2799990001", nome: "José da Silva", cpf: "39053344705", canal: "LP_6805", ticket: "119119", ticketStatus: "pending",
    posse: "HUMANO", responsavel: "Time (sem nome)", posseTipo: "TIME", coluna: "QUALIFICANDO", etiquetas: ["INSS", "Pediu humano"], ultima: "Quero falar com alguém sobre o empréstimo",
    ultimaEm: ha(144), ultimaDirecao: "IN", semRespostaMin: 144, captura: "DESVIADO_HUMANO" },
  { ...base, chave: "2799990002", telefone: "2799990002", nome: "Maria", canal: "CAMP_6500", ticket: "119140", responsavel: "LLM", posseTipo: "LLM", coluna: "QUALIFICANDO",
    etiquetas: ["INSS"], ultima: "quanto consigo?", ultimaEm: ha(52), ultimaDirecao: "IN", semRespostaMin: 52, captura: "AGUARDANDO_CPF" },
  { ...base, chave: "2788887777", telefone: "27988887777", nome: "Antônio Pereira", canal: "LP_6805", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: ["INSS", "Follow 24h", "Atuação (robô)"], ultima: "", ultimaEm: ha(300), oportunidadeId: 51 },
  { ...base, chave: "2799990010", telefone: "2799990010", nome: "", canal: "RECEPTIVO_6597", ticket: "119201", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: [], ultima: "oi, vi o anúncio", ultimaEm: ha(12), ultimaDirecao: "IN", semRespostaMin: 12, produto: "" },
  { ...base, chave: "2799990004", telefone: "2799990004", nome: "Luiz Fernando", canal: "HUMANO_2686", ticket: "119300", atendenteId: "7", responsavel: "LLM", posseTipo: "LLM",
    coluna: "EXTRATO", etiquetas: ["INSS", "Pedimos extrato", "Follow D0"], ultima: "vou mandar amanhã cedo", ultimaEm: ha(31), ultimaDirecao: "IN", semRespostaMin: 31, oportunidadeId: 50 },
  { ...base, chave: "2799990003", telefone: "2799990003", nome: "Ana Paula Rocha", cpf: "52998224725", canal: "RECEPTIVO_6597", ticket: "119200", atendenteId: "9",
    responsavel: "Atendente 9", posseTipo: "TIME", coluna: "DOCUMENTOS", etiquetas: ["INSS", "Follow 48h"], manuais: ["Quente"], ultima: "Certo! Agora só falta a foto do documento.", ultimaEm: ha(80) },
  { ...base, chave: "2799990006", telefone: "2799990006", nome: "Raquel Souza Lima", cpf: "11144477735", canal: "RECEPTIVO_6597", ticket: "119050", atendenteId: "11",
    responsavel: "Atendente 11", posseTipo: "TIME", coluna: "PEDIDO", etiquetas: ["INSS", "Esteira: Assinatura"], naEsteira: "Assinatura", ultima: "Mandei o extrato ontem, e agora?",
    ultimaEm: ha(312), ultimaDirecao: "IN", semRespostaMin: 312 },
  { ...base, chave: "2799990008", telefone: "2799990008", nome: "Carlos", canal: "CAMP_6622", ticket: "119310", responsavel: "Chatflow", posseTipo: "CHATFLOW", coluna: "ENTROU",
    etiquetas: ["CLT"], produto: "CLT", ultima: "Escolha uma opção: 1 - INSS 2 - CLT", ultimaEm: ha(8) },
];

const exemplo = {
  async fila(): Promise<FilaVendas> { await espera(); return { itens: ex.map((x) => ({ ...x })), minutos: 30 }; },
  async conversa(chave: string): Promise<EventoFicha[]> {
    await espera(150);
    const it = ex.find((x) => x.chave === chave);
    return [
      { quando: it?.desde ?? ha(10), tipo: "MENSAGEM", texto: `Cliente: ${it?.ultima ?? "oi"}`, quem: it?.canal },
      { quando: ha(200), tipo: "MENSAGEM", texto: "Enviada: Olá! Sou a assistente da Carrera Carneiro. Posso simular seu empréstimo?", quem: it?.canal },
    ];
  },
  async kanban(dias = 3): Promise<Kanban> {
    await espera();
    return { colunas: COLS, itens: exKanban.map((x) => ({ ...x })), total: exKanban.length, dias, minutos: 30,
      equipe: ["Carrera", "Ana", "Bruno"], atendentesSemNome: ["9", "11"] };
  },
  async card(d: { chave: string; responsavel?: string; etiquetas?: string[] }): Promise<{ ok: boolean; responsavel: string; etiquetas: string[] }> {
    await espera(150);
    exKanban = exKanban.map((x) => x.chave !== d.chave ? x : {
      ...x, manuais: d.etiquetas ?? x.manuais,
      ...(d.responsavel !== undefined ? { responsavel: d.responsavel || "", posseTipo: d.responsavel ? "TIME" as const : x.posseTipo } : {}) });
    const c = exKanban.find((x) => x.chave === d.chave);
    return { ok: true, responsavel: c?.responsavel ?? "", etiquetas: c?.manuais ?? [] };
  },
  async atendente(d: { id: string; nome: string }): Promise<{ ok: boolean }> {
    await espera(150);
    exKanban = exKanban.map((x) => x.atendenteId === d.id ? { ...x, responsavel: d.nome, posseTipo: d.nome.toUpperCase() === "LLM" ? "LLM" : "TIME" } : x);
    return { ok: true };
  },
  async novoAtendimento(_d: { cpf: string; telefone: string; origem: string; nota: string }): Promise<{ ok: boolean; podeSimular: boolean }> {
    await espera(200); return { ok: true, podeSimular: true };
  },
};

async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`/api/portal/mesa/vendas${caminho}`, {
    method: corpo !== undefined ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
    headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(r.status === 422 ? "Confira o CPF." : r.status === 503 ? "Falta criar a tabela do kanban no servidor." : "Não foi possível carregar agora.");
  return (await r.json()) as T;
}

const real: typeof exemplo = {
  fila: () => chamar("/fila"),
  conversa: (chave) => chamar(`/conversa/${chave}`),
  kanban: (dias = 3) => chamar(`/kanban?dias=${dias}`),
  card: (d) => chamar("/card", d),
  atendente: (d) => chamar("/atendente", d),
  novoAtendimento: (d) => chamar("/atendimento", d),
};

export const apiVendas = MODO_REAL ? real : exemplo;
