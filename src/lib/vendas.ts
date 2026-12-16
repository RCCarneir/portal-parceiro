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
  if (!r.ok) throw new Error(r.status === 422 ? "Confira o CPF." : "Não foi possível carregar agora.");
  return (await r.json()) as T;
}

const real: typeof exemplo = {
  fila: () => chamar("/fila"),
  conversa: (chave) => chamar(`/conversa/${chave}`),
  novoAtendimento: (d) => chamar("/atendimento", d),
};

export const apiVendas = MODO_REAL ? real : exemplo;
