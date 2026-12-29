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
  /** motor v40: data prevista (followup_averbacao / Mesa) */
  previsao?: string | null; previsaoAviso?: string | null;
}
export type PosseTipo = "TIME" | "LLM" | "CHATFLOW" | "SEM";
export interface CardKanban {
  chave: string;              // telefone (chave da Lansip) ou "op<id>" para LP sem telefone
  telefone: string;
  nome: string;              // o que o time usa: nome do INSS > cadastro > nome que o contato deu
  nomeContato?: string;      // o nome que a pessoa deu (WhatsApp, LP)
  nomeInss?: string;         // o nome do benefício (retorno do birô/consulta ou extrato lido)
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
  entrouEm?: string | null;
  /** motor v37: a LLM passou para o time (atlas_pendencia). respondidaEm = 1ª mensagem de atendente depois; null = ninguém respondeu */
  transferencia?: { motivo: string; rotulo: string; desde: string | null; respondidaEm: string | null; resumo?: string } | null;   // motor v36: quando o lead entrou (Entrou hoje da gestão)
  ultimaDirecao: string;
  semRespostaMin: number | null;
  oportunidadeId: number | null;
  naEsteira: string | null;
  captura: string | null;
  produto: string;
  contrato?: ContratoAndamento | null;
  /** motor v41: pedido vivo pela leitura da LLM (atlas_pedido_vivo). Atendimento aberto + pedido vivo = coluna Pedido */
  pedidoVivo?: boolean;
  /** motor v41: pedido vivo, atendimento aberto e ninguém do time (a LLM não transferiu) */
  pedidoComRobo?: boolean;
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
  /** motor v38: escreveu pela Meta na janela e não tem cartão (conferência de entrada) */
  semCartao?: { telefone: string; ticket: string | null; ultimaMsgEm: string | null }[];
  totalSemCartao?: number;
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
// Motor v37: a LLM transferiu com pedido em andamento (coluna PEDIDO, motivoTime "Pedido feito"): também é do Back office pegar.
export const pegarBack = (c: CardKanban) => valePegar(c) && ((c.motivoTime ?? "").startsWith("Na fila Back")
  || c.motivoTime === "Pedido feito" || c.transferencia?.motivo === "PEDIDO_EM_ANDAMENTO"
  || (((c.motivoTime ?? "").startsWith("Na fila") || c.motivoTime === "Robô passou para o time") && (c.coluna === "PEDIDO" || c.coluna === "ANDAMENTO")));
// o robô passou para o time de vendas e ninguém assumiu (contrato e pedido são do Back office)
export const aguardaTime = (c: CardKanban) => (!!c.doTime || c.etiquetas.includes("Pediu humano")) && valePegar(c) && !pegarBack(c)
  && !MOTIVOS_BACK.includes(c.motivoTime ?? "") && c.coluna !== "PEDIDO" && c.coluna !== "ANDAMENTO";

/**
 * Status do vendedor (21/12, funil curto aprovado pelo Carrera). Fica numa etiqueta do time no próprio card, com nome
 * fixo: aparece também na Gestão de vendas e não precisa de tabela nova. Um status por card.
 * Em atendimento: ficam na esteira. Estacionados: saem da esteira e voltam na data marcada ("Volta ...").
 * "Novo / a contatar" e "Pedido / contrato" não são etiqueta: saem do card (sem status / coluna do kanban).
 */
export const STATUS_ATIVOS = ["Em negociação", "Analisando proposta", "Aguardando documentos", "Ajuste interno", "Aceitou, emitir pedido"] as const;
export const STATUS_ESTACIONADOS = ["Sem limite no momento", "Não aceitou", "Não responde", "Fora do perfil", "Perdido"] as const;
export const STATUS_VENDEDOR = [...STATUS_ATIVOS, ...STATUS_ESTACIONADOS] as const;
export type StatusVendedor = (typeof STATUS_VENDEDOR)[number];
// nomes da primeira versão (21/12 de madrugada), lidos como os novos
const ANTIGOS: Record<string, StatusVendedor> = { "Aguardando extrato": "Aguardando documentos", Retorno: "Em negociação" };
const NOMES = new Set<string>([...STATUS_VENDEDOR, ...Object.keys(ANTIGOS)]);
/** Regras de cada status: data de volta (obrigatória, opcional ou sem), dias padrão e motivos. */
export const REGRA_STATUS: Record<StatusVendedor, { data: "obrigatoria" | "opcional" | "sem"; dias?: number; motivos?: string[]; dica: string }> = {
  "Em negociação": { data: "opcional", dica: "Já falou com o cliente e apresentou a oferta." },
  "Analisando proposta": { data: "obrigatoria", dias: 1, dica: "O cliente está pensando ou vendo com a família. Marque quando falar de novo." },
  "Aguardando documentos": { data: "opcional", dias: 1, dica: "Extrato, documento ou conta." },
  "Ajuste interno": { data: "opcional", dica: "Depende da Mesa ou do back office." },
  "Aceitou, emitir pedido": { data: "opcional", dica: "Emita o pedido no Potencial de crédito. Com o pedido, o card vira Pedido / contrato." },
  "Sem limite no momento": { data: "obrigatoria", dias: 30, dica: "Sem margem ou sem oferta hoje. Volta na data (20/01 se tiver aumento no reajuste)." },
  "Não aceitou": { data: "obrigatoria", dias: 15, motivos: ["Taxa", "Valor baixo", "Família não deixou", "Prazo longo", "Outro"], dica: "Reofertar na data." },
  "Não responde": { data: "obrigatoria", dias: 7, dica: "Várias tentativas sem resposta. Tenta de novo na data." },
  "Fora do perfil": { data: "sem", motivos: ["Não é aposentado ou pensionista", "BPC/LOAS", "Representante legal", "Outro"], dica: "Não é público do consignado INSS hoje." },
  Perdido: { data: "sem", motivos: ["Fechou com outro", "Não quer mais", "Outro"], dica: "Não volta. Só a gestão vê." },
};
export const estacionado = (s: StatusVendedor | "") => !!s && (STATUS_ESTACIONADOS as readonly string[]).includes(s);
export const statusDoCard = (c: Pick<CardKanban, "manuais">): StatusVendedor | "" => {
  const t = c.manuais.find((x) => NOMES.has(x));
  return t ? (ANTIGOS[t] ?? (t as StatusVendedor)) : "";
};
const VOLTA = "Volta ";
const MOTIVO = "Motivo: ";
/** Data de volta do card ("Volta AAAA-MM-DD HH:MM"), na hora local. */
export const voltaDoCard = (c: Pick<CardKanban, "manuais">): Date | null => {
  const t = c.manuais.find((x) => x.startsWith(VOLTA));
  const m = t?.slice(VOLTA.length).match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 9), +(m[5] ?? 0)) : null;
};
export const motivoDoCard = (c: Pick<CardKanban, "manuais">) => c.manuais.find((x) => x.startsWith(MOTIVO))?.slice(MOTIVO.length) ?? "";
/** Etiquetas do card com o status trocado; a data de volta e o motivo vão junto (as outras etiquetas ficam). */
export const comStatus = (manuais: string[], st: StatusVendedor | "", extra: { volta?: Date | null; motivo?: string } = {}) => {
  const d = extra.volta;
  const p = (n: number) => String(n).padStart(2, "0");
  return [...manuais.filter((t) => !NOMES.has(t) && !t.startsWith(VOLTA) && !t.startsWith(MOTIVO)), ...(st ? [st] : []),
    ...(st && d ? [`${VOLTA}${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`] : []),
    ...(st && extra.motivo ? [`${MOTIVO}${extra.motivo}`.slice(0, 30)] : [])];
};
export const temPedido = (c: Pick<CardKanban, "coluna">) => c.coluna === "PEDIDO" || c.coluna === "ANDAMENTO";
/** Fase do card: com pedido ou contrato vira "Pedido / contrato" sozinho (menos se estacionado); sem status é "Novo". */
export type Fase = StatusVendedor | "NOVO" | "PEDIDO";
export const faseDoCard = (c: Pick<CardKanban, "coluna" | "manuais">): Fase => { const st = statusDoCard(c); return temPedido(c) && !estacionado(st) ? "PEDIDO" : st || "NOVO"; };
/** Etiquetas do sistema do vendedor (status, volta, motivo): não aparecem como etiqueta solta. */
export const etiquetaDeStatus = (t: string) => NOMES.has(t) || t.startsWith(VOLTA) || t.startsWith(MOTIVO);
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

// como o motor v35+ manda para o quadro: Qualificando e Extrato solicitado são uma coluna só
const COLS: Kanban["colunas"] = [{ id: "ENTROU", nome: "Entrou" }, { id: "EXTRATO", nome: "Qualificação e extrato" },
  { id: "NEGOCIACAO", nome: "Negociação" }, { id: "DOCUMENTOS", nome: "Documentos" }, { id: "PEDIDO", nome: "Pedido" },
  { id: "ANDAMENTO", nome: "Contrato em andamento" }];
const base: Pick<CardKanban, "ticket" | "ticketStatus" | "atendenteId" | "posse" | "manuais" | "ultimaDirecao" | "semRespostaMin" | "oportunidadeId" | "naEsteira" | "captura" | "produto" | "cpf"> = {
  ticket: null, ticketStatus: "", atendenteId: null, posse: "", manuais: [], ultimaDirecao: "OUT", semRespostaMin: null,
  oportunidadeId: null, naEsteira: null, captura: null, produto: "INSS", cpf: "" };
let exKanban: CardKanban[] = [
  { ...base, chave: "2799990001", doTime: true, motivoTime: "Pediu humano", telefone: "2799990001", nome: "José da Silva", cpf: "39053344705", canal: "LP_6805", ticket: "119119", ticketStatus: "pending",
    posse: "HUMANO", responsavel: "Time (sem nome)", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS", "Pediu humano"], ultima: "Quero falar com alguém sobre o empréstimo",
    ultimaEm: ha(144), ultimaDirecao: "IN", semRespostaMin: 144, captura: "DESVIADO_HUMANO", calor: 1, calorRotulo: "Morno" },
  { ...base, chave: "2799990002", doTime: true, motivoTime: "Quente e parado", telefone: "2799990002", nome: "Maria", canal: "CAMP_6500", ticket: "119140", responsavel: "LLM", posseTipo: "LLM", coluna: "EXTRATO", calor: 2, calorRotulo: "Quente",
    etiquetas: ["INSS"], ultima: "quanto consigo?", ultimaEm: ha(52), ultimaDirecao: "IN", semRespostaMin: 52, captura: "AGUARDANDO_CPF" },
  { ...base, chave: "2788887777", doTime: false, motivoTime: "", telefone: "27988887777", nome: "Antônio Pereira", canal: "LP_6805", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: ["INSS", "Follow 24h", "Atuação (robô)"], ultima: "", ultimaDirecao: "", ultimaEm: ha(300), oportunidadeId: 51, calor: 0, calorRotulo: "Frio" },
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
    responsavel: "LLM", posseTipo: "LLM", coluna: "PEDIDO", etiquetas: ["INSS", "Pedido com o robô"], pedidoVivo: true, pedidoComRobo: true, naEsteira: "Assinatura", ultima: "Recebi o link, é seguro?", ultimaEm: ha(20),
    contrato: { etapa: "ASSINATURA", fase: "Assinatura", status: "AGUARDANDO ASSINATURA", banco: "FACTA", tabela: "NOVO 84", valor: 5400, contrato: "", responsavel: "Maiara",
      horas: 5, atrasado: false, prazoH: 24, desde: ha(300), outros: 1 } },
  { ...base, chave: "2733332222", doTime: false, motivoTime: "", telefone: "27933332222", nome: "Joana Lemos", canal: "LP_6805", responsavel: "", posseTipo: "SEM", coluna: "ENTROU",
    etiquetas: ["INSS", "Follow 48h"], ultima: "", ultimaEm: ha(60 * 60), oportunidadeId: 56, calor: 0, calorRotulo: "Frio", campanha: true },
  { ...base, chave: "2799990042", doTime: true, motivoTime: "Com o time", telefone: "2799990042", nome: "Francisca dos Santos Lima", nomeInss: "Francisca dos Santos Lima", nomeContato: "Chica", cpf: "16144469802", canal: "LP_6805", ticket: "119288",
    atendenteId: "9", responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS"], manuais: ["Analisando proposta", "Volta 2026-12-22 15:30"],
    ultima: "Pode mandar que eu vejo com meu filho", ultimaEm: ha(42), ultimaDirecao: "IN", semRespostaMin: 42, calor: 2, calorRotulo: "Quente" },
  { ...base, chave: "2799990043", doTime: true, motivoTime: "Com o time", telefone: "2799990043", nome: "Antônio Ferreira", canal: "LP_6805", ticket: "119290",
    responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "EXTRATO", etiquetas: ["INSS"], manuais: ["Enviado por Carrera"],
    ultima: "Quero ver a portabilidade", ultimaEm: ha(5), ultimaDirecao: "IN", semRespostaMin: 5 },
  { ...base, chave: "2799990044", doTime: true, motivoTime: "Com o time", telefone: "2799990044", nome: "", cpf: "98765432100", canal: "CAMP_6622", ticket: "119291",
    responsavel: "Juliana Scopel", posseTipo: "TIME", coluna: "NEGOCIACAO", etiquetas: ["INSS"], manuais: ["Sem limite no momento", "Volta 2026-12-20 10:00"],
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
  async kanban(dias = 3, _fresco = false): Promise<Kanban> {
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
  async in100(): Promise<In100> {
    await espera();
    const d = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE"); };
    return { total: 3, valor: 54000, ligar: 1, itens: [
      { cpf: "11144477735", nome: "Raquel Souza Lima", valor: 30000, libera: d(0), dias: 0, status: "AGUARDANDO_D1", disparadoEm: null, contato: "Disparo não chegou: Número sem WhatsApp",
        ticket: null, ultimaMsgCliente: null, ligar: true, semWhatsApp: true, telefones: [
          { numero: "41998887766", tipo: "CELULAR", fonte: "LEGADO_CELULAR", recusado: true }, { numero: "4133221100", tipo: "FIXO", fonte: "LEGADO_FONECOMERCIAL", recusado: false },
          { numero: "41999990000", tipo: "CELULAR", fonte: "CADASTRO", recusado: false }] },
      { cpf: "52998224725", nome: "Sebastião Moreira", valor: 12000, libera: d(1), dias: 1, status: "AGUARDANDO_D1", disparadoEm: ha(600), contato: "Cliente respondeu",
        ticket: "119060", ultimaMsgCliente: ha(30), ligar: false, semWhatsApp: false, telefones: [{ numero: "27999990011", tipo: "CELULAR", fonte: "CONVERSA", recusado: false }] },
      { cpf: "39053344705", nome: "José da Silva", valor: 12000, libera: d(5), dias: 5, status: "AGUARDANDO_D1", disparadoEm: null, contato: "Ainda não avisado",
        ticket: "119119", ultimaMsgCliente: null, ligar: false, semWhatsApp: false, telefones: [{ numero: "27999990001", tipo: "CELULAR", fonte: "CONVERSA", recusado: false }] },
    ] };
  },
  async disparos(): Promise<Disparos> {
    await espera();
    return { total: 3, ligar: 2, valorParado: 42377, assumidos: 0, jaEscreveram: 1, dias: 7, itens: [
      { cpf: "11144477735", nome: "Raquel Souza Lima", frente: "IN100", frenteRotulo: "IN100", motivo: "NUMERO_SEM_WHATSAPP", motivoRotulo: "Número sem WhatsApp", acao: "LIGAR",
        tipo: "ATLAS_IN100_D89", quando: ha(300), origem: "META_DEPOIS", ticket: null, canal: "", valor: 30000, telefone: "41998887766", contatoPor: "", contatoEm: "",
        telefones: [{ numero: "41998887766", tipo: "CELULAR", fonte: "LEGADO_CELULAR", recusado: true }, { numero: "4133221100", tipo: "FIXO", fonte: "LEGADO_FONECOMERCIAL", recusado: false }] },
      { cpf: "16144469802", nome: "Francisca dos Santos Lima", frente: "MESA", frenteRotulo: "Mesa", motivo: "FORA_DA_JANELA_24H", motivoRotulo: "Fora da janela de 24 h", acao: "LIGAR",
        tipo: "REGUAPED_ASSINATURA", quando: ha(200), origem: "META_DEPOIS", ticket: "119288", canal: "LP_6805", valor: 12377.02, telefone: "27999990042", contatoPor: "", contatoEm: "",
        telefones: [{ numero: "27999990042", tipo: "CELULAR", fonte: "CONVERSA", recusado: false }] },
      { cpf: "98765432100", nome: "", frente: "CAMPANHA", frenteRotulo: "Campanha", motivo: "CLIENTE_PAROU_MARKETING", motivoRotulo: "Cliente parou de receber", acao: "NAO_CONTATAR",
        tipo: "CAMP", quando: ha(900), origem: "META_DEPOIS", ticket: null, canal: "", valor: null, telefone: "", contatoPor: "", contatoEm: "", telefones: [] },
    ] };
  },
  async contatoDisparo(_d: { cpf: string; frente: string }): Promise<{ ok: boolean; contatoPor: string; contatoEm: string }> {
    await espera(200); return { ok: true, contatoPor: "Você", contatoEm: new Date().toISOString() };
  },
};


// ---- v40 (24/12): IN100 liberando e Disparo não chegou ----
export interface OpcaoFone { numero: string; tipo: "CELULAR" | "FIXO" | string; fonte: string; recusado: boolean }
export interface In100Item {
  cpf: string; nome: string; valor: number | null; libera: string | null; dias: number | null; status: string; disparadoEm: string | null;
  contato: string; ticket: string | null; ultimaMsgCliente: string | null; ligar: boolean; semWhatsApp: boolean; telefones: OpcaoFone[];
}
export interface In100 { itens: In100Item[]; total: number; valor?: number; ligar?: number }
export type AcaoDisparo = "LIGAR" | "NAO_CONTATAR" | "INTERNO";
export interface DisparoItem {
  cpf: string; nome: string; frente: string; frenteRotulo: string; motivo: string; motivoRotulo: string; acao: AcaoDisparo; tipo: string;
  quando: string | null; origem: string; ticket: string | null; canal: string; valor: number | null; telefone: string;
  contatoPor: string; contatoEm: string; telefones: OpcaoFone[];
}
export interface Disparos { itens: DisparoItem[]; total: number; ligar?: number; valorParado?: number; assumidos?: number; jaEscreveram?: number; dias?: number }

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
  kanban: (dias = 3, fresco = false) => chamar(`/kanban?dias=${dias}${fresco ? "&fresco=1" : ""}`),
  abandonados: () => chamar("/abandonados"),
  card: (d) => chamar("/card", d),
  atendente: (d) => chamar("/atendente", d),
  novoAtendimento: (d) => chamar("/atendimento", d),
  in100: () => chamar("/in100"),
  disparos: () => chamar("/disparos"),
  contatoDisparo: (d) => chamar("/disparos/contato", d),
};

export const apiVendas = MODO_REAL ? real : exemplo;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** O nome que o contato deu, só quando é diferente do nome que o card mostra (o do INSS ou do cadastro). */
export function contatoDiferente(nome: string | undefined, contato: string | undefined): string {
  const c = (contato ?? "").trim();
  if (!c || !nome) return "";
  const a = semAcento(nome), b = semAcento(c);
  return a === b || a.startsWith(b + " ") ? "" : c;
}
