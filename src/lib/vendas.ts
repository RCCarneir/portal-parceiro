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
export type ColunaKanban = "ENTROU" | "QUALIFICANDO" | "NEGOCIACAO" | "EXTRATO" | "DOCUMENTOS" | "PEDIDO" | "ANDAMENTO";
/** Contrato do cliente que está na esteira (Panorama/Mesa): o mais urgente, se houver mais de um. */
export interface ContratoAndamento {
  etapa: string; fase: string; status: string; banco: string; tabela: string; valor: number; contrato: string;
  responsavel: string; horas: number; atrasado: boolean; prazoH: number; desde: string | null; outros: number;
}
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
  contrato?: ContratoAndamento | null;
  calor?: number;            // 0 frio (só entrou), 1 morno (respondeu ou deu o CPF), 2 quente (simulou ou viu oferta)
  calorRotulo?: string;
  campanha?: boolean;
  atendenteLansip?: string;  // quem está no ticket na Lansip: só informação, não muda a coluna nem o "com o time"
  doTime?: boolean;          // pediu humano, quente e parado, objeção, pedido, contrato atrasado ou já com alguém do time
  motivoTime?: string;
  valor?: number | null;        // passou do prazo da prospecção sem responder: foi para campanha, sai do quadro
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
  regraTime?: { paradoMin: number; valorMin: number };
  // regra 1 do legado: recusa/despedida do robô ou do time e o cliente não voltou. Saem do quadro do dia.
  encerrados?: Encerrado[];
  totalEncerrados?: number;
}
export interface Encerrado { chave: string; nome: string; ticket: string | null; motivo: string; em: string | null; coluna: ColunaKanban }
// só gestão: do time e parados há N dias (padrão 3), olhando 7 dias
export interface Abandonados { itens: (CardKanban & { paradoMin: number })[]; total: number; dias: number }

// 21/12: as regras das filas "Para pegar" saíram da página do kanban para a Minha mesa usar as mesmas.
/** Pediu atendimento humano e ninguém do time pegou ainda: entra na fila de todo vendedor para Assumir. */

// o robô mandou para o time (pediu humano, quente e parado, objeção, pedido...) e ninguém do time assumiu: alerta no card
// Fica fora: contrato e pedido (são do Back office), ticket já fechado na Lansip e card de teste.
export const MOTIVOS_BACK = ["Contrato atrasado", "Cliente com contrato esperando resposta", "Pedido feito"];
export const semDono = (c: CardKanban) => !(c.posseTipo === "TIME" && !!c.responsavel && c.responsavel !== "Time (sem nome)");
export const valePegar = (c: CardKanban) => !c.campanha && semDono(c) && c.ticketStatus !== "closed" && !/^teste\b/i.test((c.nome || "").trim());
// transferido para a fila do Back Office na Lansip e ninguém atendeu: é do Back office pegar
// Também vai para o Back office o que tem pedido ou contrato e o robô mandou para a fila de Vendas (o bot ainda erra a fila).
export const pegarBack = (c: CardKanban) => valePegar(c) && ((c.motivoTime ?? "").startsWith("Na fila Back")
  || (((c.motivoTime ?? "").startsWith("Na fila") || c.motivoTime === "Robô passou para o time") && (c.coluna === "PEDIDO" || c.coluna === "ANDAMENTO")));
// o robô passou para o time de vendas e ninguém assumiu (contrato e pedido são do Back office)
export const aguardaTime = (c: CardKanban) => (!!c.doTime || c.etiquetas.includes("Pediu humano")) && valePegar(c) && !pegarBack(c)
  && !MOTIVOS_BACK.includes(c.motivoTime ?? "") && c.coluna !== "PEDIDO" && c.coluna !== "ANDAMENTO";

/**
 * Minha mesa (21/12): o status da lista do vendedor fica numa etiqueta do time no próprio card, com nome fixo.
 * Assim aparece também no kanban da gestão e não precisa de tabela nova. Um status por card.
 */
export const STATUS_VENDEDOR = ["Analisando proposta", "Retorno", "Ajuste interno", "Aguardando extrato"] as const;
export type StatusVendedor = (typeof STATUS_VENDEDOR)[number];
export const statusDoCard = (c: Pick<CardKanban, "manuais">): StatusVendedor | "" =>
  (c.manuais.find((t) => (STATUS_VENDEDOR as readonly string[]).includes(t)) as StatusVendedor | undefined) ?? "";
/** Etiquetas do card com o status trocado (as outras etiquetas ficam). */
export const comStatus = (manuais: string[], st: StatusVendedor | "") =>
  [...manuais.filter((t) => !(STATUS_VENDEDOR as readonly string[]).includes(t)), ...(st ? [st] : [])];
/** Gestão mandou o lead para alguém: etiqueta "Enviado por <primeiro nome>" (até 30 letras, limite da etiqueta). */
export const enviadoPor = (quem: string) => `Enviado por ${quem.trim().split(/\s+/)[0]}`.slice(0, 30);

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
  { id: "NEGOCIACAO", nome: "Negociação" }, { id: "EXTRATO", nome: "Extrato solicitado" }, { id: "DOCUMENTOS", nome: "Documentos" }, { id: "PEDIDO", nome: "Pedido" },
  { id: "ANDAMENTO", nome: "Contrato em andamento" }];
const base: Pick<CardKanban, "ticket" | "ticketStatus" | "atendenteId" | "posse" | "manuais" | "ultimaDirecao" | "semRespostaMin" | "oportunidadeId" | "naEsteira" | "captura" | "produto" | "cpf"> = {
  ticket: null, ticketStatus: "", atendenteId: null, posse: "", manuais: [], ultimaDirecao: "OUT", semRespostaMin: null,
  oportunidadeId: null, naEsteira: null, captura: null, produto: "INSS", cpf: "" };
let exKanban: CardKanban[] = [
  { ...base, chave: "2799990001", doTime: true, motivoTime: "Pediu humano", telefone: "2799990001", nome: "José da Silva", cpf: "39053344705", canal: "LP_6805", ticket: "119119", ticketStatus: "pending",
    posse: "HUMANO", responsavel: "Time (sem nome)", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS", "Pediu humano"], ultima: "Quero falar com alguém sobre o empréstimo",
    ultimaEm: ha(144), ultimaDirecao: "IN", semRespostaMin: 144, captura: "DESVIADO_HUMANO", calor: 1, calorRotulo: "Morno" },
  { ...base, chave: "2799990002", doTime: true, motivoTime: "Quente e parado", telefone: "2799990002", nome: "Maria", canal: "CAMP_6500", ticket: "119140", responsavel: "LLM", posseTipo: "LLM", coluna: "QUALIFICANDO", calor: 2, calorRotulo: "Quente",
    etiquetas: ["INSS"], ultima: "quanto consigo?", ultimaEm: ha(52), ultimaDirecao: "IN", semRespostaMin: 52, captura: "AGUARDANDO_CPF" },
  { ...base, chave: "2788887777", doTime: false, motivoTime: "", telefone: "27988887777", nome: "Antônio Pereira", canal: "LP_6805", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: ["INSS", "Follow 24h", "Atuação (robô)"], ultima: "", ultimaEm: ha(300), oportunidadeId: 51, calor: 0, calorRotulo: "Frio" },
  { ...base, chave: "2799990010", doTime: false, motivoTime: "", telefone: "2799990010", nome: "", canal: "RECEPTIVO_6597", ticket: "119201", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: [], ultima: "oi, vi o anúncio", ultimaEm: ha(12), ultimaDirecao: "IN", semRespostaMin: 12, produto: "" },
  { ...base, chave: "2799990004", doTime: false, motivoTime: "", telefone: "2799990004", nome: "Luiz Fernando", canal: "HUMANO_2686", ticket: "119300", atendenteId: "7", responsavel: "LLM", posseTipo: "LLM",
    coluna: "EXTRATO", etiquetas: ["INSS", "Pedimos extrato", "Follow D0"], ultima: "vou mandar amanhã cedo", ultimaEm: ha(31), ultimaDirecao: "IN", semRespostaMin: 31, oportunidadeId: 50 },
  { ...base, chave: "2799990003", doTime: true, motivoTime: "Com o time", telefone: "2799990003", nome: "Ana Paula Rocha", cpf: "52998224725", canal: "RECEPTIVO_6597", ticket: "119200", atendenteId: "9",
    responsavel: "Atendente 9", posseTipo: "TIME", coluna: "DOCUMENTOS", etiquetas: ["INSS", "Follow 48h"], manuais: ["Quente"], ultima: "Certo! Agora só falta a foto do documento.", ultimaEm: ha(80) },
  { ...base, chave: "2799990006", doTime: true, motivoTime: "Contrato atrasado", telefone: "2799990006", nome: "Raquel Souza Lima", cpf: "11144477735", canal: "LP_6805", ticket: "119050", atendenteId: "11",
    responsavel: "Atendente 11", posseTipo: "TIME", coluna: "ANDAMENTO", etiquetas: ["INSS", "Contrato atrasado"], naEsteira: "Averbação", ultima: "E o meu dinheiro, quando cai?",
    ultimaEm: ha(89), ultimaDirecao: "IN", semRespostaMin: 89,
    contrato: { etapa: "AVERBACAO", fase: "Averbação", status: "AGUARDANDO AVERBAÇÃO DA PORTABILIDADE DIGITAL", banco: "BRB", tabela: "INCONTA > REFIN DA PORTABILIDADE > Tx 1,85 > DIGITAL",
      valor: 12377.02, contrato: "", responsavel: "Milene", horas: 174, atrasado: true, prazoH: 24, desde: ha(174 * 60), outros: 0 } },
  { ...base, chave: "2799990011", doTime: false, motivoTime: "", telefone: "2799990011", nome: "Sebastião Moreira", cpf: "52998224725", canal: "RECEPTIVO_6597", ticket: "119060",
    responsavel: "LLM", posseTipo: "LLM", coluna: "ANDAMENTO", etiquetas: ["INSS"], naEsteira: "Assinatura", ultima: "Recebi o link, é seguro?", ultimaEm: ha(20),
    contrato: { etapa: "ASSINATURA", fase: "Assinatura", status: "AGUARDANDO ASSINATURA", banco: "FACTA", tabela: "NOVO 84", valor: 5400, contrato: "", responsavel: "Maiara",
      horas: 5, atrasado: false, prazoH: 24, desde: ha(300), outros: 1 } },
  { ...base, chave: "2733332222", doTime: false, motivoTime: "", telefone: "27933332222", nome: "Joana Lemos", canal: "LP_6805", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: ["INSS", "Follow 48h"], ultima: "", ultimaEm: ha(60 * 60), oportunidadeId: 56, calor: 0, calorRotulo: "Frio", campanha: true },
  { ...base, chave: "2799990042", doTime: true, motivoTime: "Com o time", telefone: "2799990042", nome: "Francisca dos Santos Lima", cpf: "16144469802", canal: "LP_6805", ticket: "119288",
    atendenteId: "9", responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS"], manuais: ["Analisando proposta"],
    ultima: "Pode mandar que eu vejo com meu filho", ultimaEm: ha(42), ultimaDirecao: "IN", semRespostaMin: 42, calor: 2, calorRotulo: "Quente" },
  { ...base, chave: "2799990043", doTime: true, motivoTime: "Com o time", telefone: "2799990043", nome: "Antônio Ferreira", canal: "LP_6805", ticket: "119290",
    responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "QUALIFICANDO", etiquetas: ["INSS"], manuais: ["Enviado por Carrera"],
    ultima: "Quero ver a portabilidade", ultimaEm: ha(5), ultimaDirecao: "IN", semRespostaMin: 5 },
  { ...base, chave: "2799990044", doTime: true, motivoTime: "Com o time", telefone: "2799990044", nome: "João Martins", cpf: "98765432100", canal: "CAMP_6622", ticket: "119291",
    responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS"], manuais: ["Retorno"],
    ultima: "Seu João, conseguiu ver a proposta?", ultimaEm: ha(180), ultimaDirecao: "OUT" },
  { ...base, chave: "2799990045", doTime: true, motivoTime: "Com o time", telefone: "2799990045", nome: "Berenice Alves", cpf: "52998224725", canal: "HUMANO_2686", ticket: "119292",
    responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "EXTRATO", etiquetas: ["INSS"], manuais: ["Ajuste interno"],
    ultima: "[documento] extrato.pdf", ultimaEm: ha(65), ultimaDirecao: "IN", semRespostaMin: 65 },
  { ...base, chave: "2799990008", doTime: false, motivoTime: "", telefone: "2799990008", nome: "Carlos", canal: "CAMP_6622", ticket: "119310", responsavel: "Chatflow", posseTipo: "CHATFLOW", coluna: "ENTROU",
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
      equipe: ["Carrera", "Ana", "Bruno"], atendentesSemNome: ["9", "11"], regraTime: { paradoMin: 60, valorMin: 3000 } };
  },
  async abandonados(): Promise<Abandonados> {
    await espera();
    return { itens: exKanban.slice(0, 1).map((x) => ({ ...x, paradoMin: 60 * 24 * 4 })), total: 1, dias: 3 };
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
  abandonados: () => chamar("/abandonados"),
  card: (d) => chamar("/card", d),
  atendente: (d) => chamar("/atendente", d),
  novoAtendimento: (d) => chamar("/atendimento", d),
};

export const apiVendas = MODO_REAL ? real : exemplo;
