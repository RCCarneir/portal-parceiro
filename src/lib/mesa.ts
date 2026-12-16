/**
 * MESA do time (16/12): uma tela de trabalho — Meu dia, ficha do cliente, caixa preta e agenda.
 * Os painéis atuais seguem só para ver as esteiras; aqui o time trabalha.
 * Status do caso = onde ele está; tarefa = o que fazer e quando (substitui "Contato 1…6").
 */
import { MODO_REAL } from "./api";

export type Setor = "BACK_OFFICE" | "VENDAS" | "ESTAGIARIO";
export type TipoTarefa = "RETORNO" | "DOCUMENTO" | "ANALISE" | "ASSINATURA" | "DESBLOQUEIO" | "ANUENCIA" | "PAGAMENTO" | "OUTRA";
export type StatusCaso =
  | "PENDENCIA_DOCUMENTOS" | "ANALISANDO_PROPOSTA" | "ANALISANDO_AUMENTO" | "ACEITOU" | "NAO_ACEITOU"
  | "SEM_MARGEM" | "SEM_LIMITE" | "REPRESENTANTE_LEGAL" | "BPC_LOAS" | "AGUARDANDO_ASSINATURA"
  | "DESBLOQUEIO" | "ANUENCIA" | "PAGO" | "RECUSADO";

export const SETORES: Record<Setor, string> = { BACK_OFFICE: "Back Office", VENDAS: "Vendas", ESTAGIARIO: "Estagiário" };

export const TIPOS_TAREFA: Record<TipoTarefa, { rotulo: string; cor: string }> = {
  RETORNO: { rotulo: "Retorno", cor: "bg-gelo text-marca" },
  DOCUMENTO: { rotulo: "Documento", cor: "bg-erro-suave text-erro" },
  ANALISE: { rotulo: "Analisar proposta", cor: "bg-gelo text-marca" },
  ASSINATURA: { rotulo: "Assinatura", cor: "bg-destaque-suave text-alerta-texto" },
  DESBLOQUEIO: { rotulo: "Desbloqueio", cor: "bg-destaque-suave text-alerta-texto" },
  ANUENCIA: { rotulo: "Anuência", cor: "bg-destaque-suave text-alerta-texto" },
  PAGAMENTO: { rotulo: "Pagamento previsto", cor: "bg-sucesso-suave text-sucesso-texto" },
  OUTRA: { rotulo: "Tarefa", cor: "bg-bloco text-titulo" },
};

/** Funil do time: os status da "Análise de Crédito" do Panorama, sem os "Contato N" (viraram tarefas). */
export const STATUS_CASO: Record<StatusCaso, string> = {
  PENDENCIA_DOCUMENTOS: "Pendência de documentos",
  ANALISANDO_PROPOSTA: "Analisando proposta",
  ANALISANDO_AUMENTO: "Analisando proposta aumento",
  ACEITOU: "Aceitou empréstimo",
  NAO_ACEITOU: "Não aceitou",
  SEM_MARGEM: "Sem margem",
  SEM_LIMITE: "Sem limite de crédito no momento",
  REPRESENTANTE_LEGAL: "Representante legal",
  BPC_LOAS: "Oportunidade BPC/LOAS",
  AGUARDANDO_ASSINATURA: "Aguardando assinatura",
  DESBLOQUEIO: "Desbloqueio",
  ANUENCIA: "Anuência",
  PAGO: "Pago",
  RECUSADO: "Recusado",
};

export interface Tarefa {
  id: string;
  tipo: TipoTarefa;
  titulo: string;
  quando: string;            // ISO
  responsavel: string;
  setor: Setor;
  origem: "MOTOR" | "MANUAL" | "PANORAMA";
  feita: boolean;
  cliente: { cpf: string; nome: string };
  statusCaso: StatusCaso;
}

export interface EventoFicha { quando: string; tipo: "STATUS" | "MENSAGEM" | "LIGACAO" | "VIDEO" | "NOTA" | "DOCUMENTO" | "TAREFA"; texto: string; quem?: string }

export interface Ficha {
  cpf: string;
  nome: string;
  nascimento: string;
  celular: string;
  email?: string;
  statusCaso: StatusCaso;
  responsavel: string;
  setor: Setor;
  marcas: { blacklist: boolean; biometriaTse: boolean; temMeuInss: boolean };
  beneficios: { especie: string; nbFinal: string; margemLivre: number; margemCartao?: number; banco?: string }[];
  contratos: { banco: string; parcela: number; saldo: number; pagas: number; prazo: number }[];
  pedidos: { protocolo: string; status: string; valor: number; prazo: number; parceiro?: string }[];
  linhaDoTempo: EventoFicha[];
  caixaPreta: {
    regras: { regra: string; resultado: "OK" | "BLOQUEOU" | "ALERTA"; detalhe: string }[];
    tabelas: { banco: string; tabela: string; prazo: number; coeficiente: number; taxa?: number | null; valor: number; parcela: number; motivo?: string }[];
  };
}

const espera = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const hoje = (h: number, m = 0, dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d.toISOString(); };

const CLIENTES = [
  { cpf: "23201754404", nome: "Ivanildo Francisco da Silva" },
  { cpf: "11144477735", nome: "Raquel Souza Lima" },
  { cpf: "39053344705", nome: "Juscelino Ramos" },
  { cpf: "52998224725", nome: "Berenice Alves" },
  { cpf: "12345678909", nome: "Hilda Pereira" },
  { cpf: "98765432100", nome: "João Martins" },
];
const T = (id: number, tipo: TipoTarefa, titulo: string, quando: string, ci: number, statusCaso: StatusCaso, origem: "MOTOR" | "MANUAL" = "MANUAL", setor: Setor = "BACK_OFFICE", responsavel = "Maiara"): Tarefa =>
  ({ id: `T${id}`, tipo, titulo, quando, responsavel, setor, origem, feita: false, cliente: CLIENTES[ci], statusCaso });

let tarefasExemplo: Tarefa[] = [
  T(1, "DESBLOQUEIO", "Assinou ontem; falta desbloqueio no Meu INSS", hoje(9, 0, -1), 2, "DESBLOQUEIO", "MOTOR"),
  T(2, "RETORNO", "Ligar: confirmar portabilidade + refin", hoje(11, 27), 0, "ACEITOU"),
  T(3, "DOCUMENTO", "Extrato recusado (não é de hoje); pedir novo", hoje(13, 15), 1, "PENDENCIA_DOCUMENTOS", "MOTOR"),
  T(4, "ANALISE", "Proposta voltou do banco: conferir troco", hoje(14, 6), 3, "ANALISANDO_PROPOSTA", "MOTOR"),
  T(5, "ANUENCIA", "Averbado; cliente precisa confirmar em \"Confirmar Empréstimo\"", hoje(14, 34), 4, "ANUENCIA", "MOTOR"),
  T(6, "RETORNO", "Fechamento: ofertar novamente", hoje(20, 1), 5, "NAO_ACEITOU", "MANUAL", "VENDAS", "Ellen"),
  T(7, "PAGAMENTO", "PG previsto (porta)", hoje(12, 49, 3), 0, "ANUENCIA", "MOTOR"),
  T(8, "RETORNO", "Ofertar novamente", hoje(14, 22, 5), 1, "SEM_LIMITE", "MANUAL", "VENDAS", "Ellen"),
  T(9, "ASSINATURA", "Link enviado; cliente não assinou", hoje(10, 26, 1), 3, "AGUARDANDO_ASSINATURA", "MOTOR"),
];

function fichaExemplo(cpf: string): Ficha {
  const c = CLIENTES.find((x) => x.cpf === cpf) ?? CLIENTES[0];
  const st = tarefasExemplo.find((t) => t.cliente.cpf === c.cpf)?.statusCaso ?? "ANALISANDO_PROPOSTA";
  return {
    cpf: c.cpf, nome: c.nome, nascimento: "1958-03-05", celular: "41999990000", email: "cliente@exemplo.com",
    statusCaso: st, responsavel: "Maiara", setor: "BACK_OFFICE",
    marcas: { ...(marcasExemplo[c.cpf] ?? { blacklist: false, biometriaTse: true, temMeuInss: true }) },
    beneficios: [{ especie: "Aposentadoria por idade", nbFinal: "4410", margemLivre: 12.4, margemCartao: 70.6, banco: "Caixa" }],
    contratos: [
      { banco: "Paraná Banco", parcela: 271.27, saldo: 9120.4, pagas: 38, prazo: 84 },
      { banco: "Itaú Consignado", parcela: 101, saldo: 4005.94, pagas: 30, prazo: 84 },
    ],
    pedidos: [{ protocolo: "CC-000123", status: "Em validação", valor: 7000, prazo: 84, parceiro: "Venda própria" }],
    linhaDoTempo: [
      { quando: hoje(11, 30, 0), tipo: "MENSAGEM", texto: "Confirmação da portabilidade + refin enviada; cliente respondeu \"Pode mandar\"", quem: "Ellen" },
      { quando: hoje(10, 47, 0), tipo: "STATUS", texto: "Status: Aceitou empréstimo", quem: "Ellen" },
      { quando: hoje(16, 20, -1), tipo: "DOCUMENTO", texto: "Extrato INSS lido (titular confere)" },
      { quando: hoje(15, 2, -1), tipo: "LIGACAO", texto: "Ligação 4 min: cliente quer trocar o banco", quem: "Maiara" },
    ],
    caixaPreta: {
      regras: [
        { regra: "Titular do extrato", resultado: "OK", detalhe: "CPF e nome do extrato conferem com o cadastro" },
        { regra: "Margem livre (VAL3)", resultado: "ALERTA", detalhe: "R$ 12,40 livres; novo só com portabilidade" },
        { regra: "Idade x prazo", resultado: "OK", detalhe: "68 anos: até 84x em todos os bancos da grade" },
        { regra: "Parcelas pagas para portar (VAL4)", resultado: "BLOQUEOU", detalhe: "Itaú: 30 pagas; BRB exige 36 → contrato fora da porta" },
      ],
      tabelas: [
        { banco: "BRB", tabela: "PORT + REFIN 84", prazo: 84, coeficiente: 0.02268, taxa: 1.65, valor: 7000, parcela: 271.27 },
        { banco: "FACTA", tabela: "SMART 2", prazo: 96, coeficiente: 0.02227, taxa: 1.66, valor: 6950, parcela: 271.27 },
        { banco: "PAN", tabela: "PORT 84", prazo: 84, coeficiente: 0.0231, taxa: 1.72, valor: 0, parcela: 271.27, motivo: "Idade acima do limite da tabela (66)" },
      ],
    },
  };
}
const marcasExemplo: Record<string, Ficha["marcas"]> = {};

const exemplo = {
  async tarefas(): Promise<Tarefa[]> { await espera(); return tarefasExemplo.map((t) => ({ ...t })); },
  async ficha(cpf: string): Promise<Ficha> { await espera(); return fichaExemplo(cpf); },
  async concluir(id: string) { await espera(150); tarefasExemplo = tarefasExemplo.map((t) => (t.id === id ? { ...t, feita: true } : t)); return { ok: true }; },
  async agendar(t: { cpf: string; tipo: TipoTarefa; titulo: string; quando: string }) {
    await espera(150);
    const c = CLIENTES.find((x) => x.cpf === t.cpf) ?? { cpf: t.cpf, nome: "Cliente" };
    tarefasExemplo = [...tarefasExemplo, { id: `T${Date.now()}`, tipo: t.tipo, titulo: t.titulo, quando: t.quando, responsavel: "Maiara",
      setor: "BACK_OFFICE", origem: "MANUAL", feita: false, cliente: c, statusCaso: tarefasExemplo.find((x) => x.cliente.cpf === t.cpf)?.statusCaso ?? "ANALISANDO_PROPOSTA" }];
    return { ok: true };
  },
  async marcar(cpf: string, marcas: Ficha["marcas"]) { await espera(150); marcasExemplo[cpf] = marcas; return { ok: true }; },
  async mudarStatus(cpf: string, status: StatusCaso) {
    await espera(150); tarefasExemplo = tarefasExemplo.map((t) => (t.cliente.cpf === cpf ? { ...t, statusCaso: status } : t)); return { ok: true };
  },
  async registrar(_cpf: string, _tipo: EventoFicha["tipo"], _texto: string) { await espera(100); return { ok: true }; },
  async busca(q: string): Promise<{ cpf: string; nome: string }[]> { await espera(150); return CLIENTES.filter((c) => c.nome.toLowerCase().includes(q.toLowerCase()) || c.cpf.includes(q.replace(/\D/g, "") || "§")); },
};

async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`/api/portal/mesa${caminho}`, {
    method: corpo !== undefined ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
    headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error("Não foi possível concluir agora.");
  return (await r.json()) as T;
}

const real: typeof exemplo = {
  tarefas: () => chamar("/tarefas"),
  ficha: (cpf) => chamar(`/ficha/${cpf}`),
  concluir: (id) => chamar(`/tarefas/${id}/concluir`, {}),
  agendar: (t) => chamar("/tarefas", t),
  marcar: (cpf, marcas) => chamar(`/ficha/${cpf}/marcas`, marcas),
  mudarStatus: (cpf, status) => chamar(`/ficha/${cpf}/status`, { status }),
  registrar: (cpf, tipo, texto) => chamar(`/ficha/${cpf}/eventos`, { tipo, texto }),
  busca: (q) => chamar(`/busca?q=${encodeURIComponent(q)}`),
};

export const apiMesa = MODO_REAL ? real : exemplo;

/** Sala de vídeo do atendimento (meet.jit.si; gravação no computador de quem atende). */
/** Nome só aleatório: nenhum dado do cliente vai para o serviço de vídeo. */
export function salaVideo() {
  const r = Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `https://meet.jit.si/CC-${r}`;
}
