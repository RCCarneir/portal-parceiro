/**
 * MESA do time (16/12): uma tela de trabalho — Meu dia, ficha do cliente, caixa preta e agenda.
 * Os painéis atuais seguem só para ver as esteiras; aqui o time trabalha.
 * Status do caso = onde ele está; tarefa = o que fazer e quando (substitui "Contato 1…6").
 */
import { MODO_REAL, paraBase64, type ArquivoEnvio } from "./api";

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

/** Esteira de produção (16/12): contratos já vendidos, por etapa. Fonte: tarefas EMPRÉSTIMOS do Panorama + motor. */
export type Etapa =
  | "VALIDACAO" | "DIGITACAO" | "ASSINATURA" | "DESBLOQUEIO" | "RETORNO" | "AVERBACAO" | "PORTABILIDADE"
  | "REFIN_PORTA" | "ANUENCIA" | "PENDENCIA" | "REVERSAO" | "PAGO" | "CANCELADO" | "DESISTENCIA";
export const FINAIS: Etapa[] = ["PAGO", "CANCELADO", "DESISTENCIA"];

export interface ItemEsteira {
  chave: string;
  etapa: Etapa;
  etapaNome?: string;
  status: string;          // status original (Panorama ou motor)
  cpf: string;
  nome: string;
  banco: string;
  tabela: string;
  valor: number;
  contrato: string;
  responsavel: string;
  desde: string;           // início da etapa
  horas: number;           // parado há
  atrasado: boolean;
  origem: "PANORAMA" | "MOTOR";
}

export interface Esteira {
  etapas: { id: Etapa; nome: string; total: number; atrasados: number; prazoH?: number | null }[];
  etapa: Etapa;
  fila: ItemEsteira[];
  importadoEm?: string | null;
}

export interface Gestao {
  etapas: { id: Etapa; nome: string }[];
  quadro: { responsavel: string; etapas: Partial<Record<Etapa, { total: number; atrasados: number }>>; total: number; atrasados: number }[];
  fluxo: { id: Etapa; nome: string; entraramHoje: number; entraramSemana: number; sairamHoje: number; sairamSemana: number; tempoMedioH: number | null }[];
  maisParados: ItemEsteira[];
  pago: { hojeQtd: number; hojeValor: number; mesQtd: number; mesValor: number };
  importadoEm?: string | null;
}

export interface OrigemReversao { motivos: Record<string, string>; assessor?: string; estabelecimento?: string; banco?: string; contratoOrigem?: string }

export interface DocumentoFicha { tipo: string; status: string; leitura: string; em: string }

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
  esteira: ItemEsteira[];
  documentos: DocumentoFicha[];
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
    esteira: [...itensExemplo.filter((x) => x.cpf === c.cpf && x.etapa === "REVERSAO").slice(0, 1), ...itensExemplo.filter((x) => x.cpf === c.cpf && x.etapa !== "REVERSAO").slice(0, 2)].map((x) => ({ ...x, etapaNome: ETAPAS_NOMES.find(([k]) => k === x.etapa)?.[1] })),
    documentos: [
      { tipo: "EXTRATO", status: "OCR_OK", leitura: "OK", em: hoje(16, 20, -1) },
      { tipo: "RG_FRENTE", status: "RECEBIDO", leitura: "", em: hoje(16, 22, -1) },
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

const ETAPAS_NOMES: [Etapa, string][] = [["VALIDACAO", "Validação"], ["DIGITACAO", "Digitação"], ["ASSINATURA", "Assinatura"],
  ["DESBLOQUEIO", "Desbloqueio"], ["RETORNO", "Retorno INSS/CIP"], ["AVERBACAO", "Averbação"], ["PORTABILIDADE", "Portabilidade"],
  ["REFIN_PORTA", "Refin da portabilidade"], ["ANUENCIA", "Anuência"], ["PENDENCIA", "Pendência"], ["REVERSAO", "Reversão"],
  ["PAGO", "Pago"], ["CANCELADO", "Cancelado"], ["DESISTENCIA", "Desistência"]];
const BANCOS_EX = ["BRB", "FACTA", "C6", "PAN", "Daycoval"];
const STATUS_EX: Record<Etapa, string[]> = {
  VALIDACAO: ["VALIDAÇÃO"], DIGITACAO: ["DIGITAÇÃO CONSIGNADO DIGITAL", "DIGITADO EM ANDAMENTO DIGITAL"],
  ASSINATURA: ["AGUARDANDO ASSINATURA DIGITAL", "ASSINATURA PENDENTE 2"], DESBLOQUEIO: ["PENDENCIA DESBLOQUEIO", "AGUARDANDO RESULTADO DESBLOQUEIO"],
  RETORNO: ["AGUARDANDO RETORNO INSS DIGITAL", "AGUARDANDO RETORNO DA CIP DIGITAL"], AVERBACAO: ["CONTRATO AVERBADO DIGITAL"],
  PORTABILIDADE: ["PORTABILIDADE", "AGUARDANDO AVERBAÇÃO DA PORTABILIDADE DIGITAL"], REFIN_PORTA: ["AGUARDANDO AVERBAÇÃO DA REFIN DA PORTABILIDAD"],
  ANUENCIA: ["FORMALIZADO"], PENDENCIA: ["PENDENCIA DE DOCUMENTOS", "DADOS CADASTRAIS DIVIRGENTES"], REVERSAO: ["RE-ANALISE / REVERSÃO"],
  PAGO: ["PAGO DIGITAL"], CANCELADO: ["CANCELADO"], DESISTENCIA: ["DESISTENCIA"],
};
const itensExemplo: ItemEsteira[] = ETAPAS_NOMES.flatMap(([et], i) =>
  Array.from({ length: [5, 9, 7, 4, 3, 2, 3, 1, 2, 2, 3, 12, 4, 1][i] }, (_, j) => {
    const c = CLIENTES[(i + j) % CLIENTES.length];
    const horas = ((i * 7 + j * 13) % 60) + 0.5;
    return { chave: `E${i}-${j}`, etapa: et, status: STATUS_EX[et][j % STATUS_EX[et].length], cpf: c.cpf, nome: c.nome,
      banco: BANCOS_EX[(i + j) % BANCOS_EX.length], tabela: j % 2 ? "PORT + REFIN 84" : "NOVO 96", valor: 3500 + ((i * 1300 + j * 700) % 9000),
      contrato: `${700000 + i * 100 + j}`, responsavel: ["Maiara", "Ellen", "Rafael"][(i + j) % 3], desde: new Date(Date.now() - horas * 3600e3).toISOString(),
      horas, atrasado: !FINAIS.includes(et) && horas > 24, origem: et === "ANUENCIA" || et === "DESISTENCIA" ? "MOTOR" : "PANORAMA" } as ItemEsteira;
  }));

function gestaoExemplo(): Gestao {
  const abertos = itensExemplo.filter((x) => !FINAIS.includes(x.etapa));
  const quadro = new Map<string, Gestao["quadro"][number]>();
  for (const it of abertos) {
    const q = quadro.get(it.responsavel) ?? { responsavel: it.responsavel, etapas: {}, total: 0, atrasados: 0 };
    const c = q.etapas[it.etapa] ?? { total: 0, atrasados: 0 };
    c.total++; c.atrasados += it.atrasado ? 1 : 0; q.etapas[it.etapa] = c; q.total++; q.atrasados += it.atrasado ? 1 : 0;
    quadro.set(it.responsavel, q);
  }
  const pagos = itensExemplo.filter((x) => x.etapa === "PAGO");
  return {
    etapas: ETAPAS_NOMES.filter(([k]) => !FINAIS.includes(k)).map(([id, nome]) => ({ id, nome })),
    quadro: [...quadro.values()].sort((a, b) => b.total - a.total),
    fluxo: ETAPAS_NOMES.filter(([k]) => !FINAIS.includes(k)).map(([id, nome], i) => {
      const l = abertos.filter((x) => x.etapa === id);
      return { id, nome, entraramHoje: (i * 3) % 5, entraramSemana: 6 + i * 2, sairamHoje: (i * 2) % 4, sairamSemana: 5 + i,
        tempoMedioH: l.length ? Math.round((l.reduce((s, x) => s + x.horas, 0) / l.length) * 10) / 10 : null };
    }),
    maisParados: [...abertos].sort((a, b) => b.horas - a.horas).slice(0, 10).map((x) => ({ ...x, etapaNome: ETAPAS_NOMES.find(([k]) => k === x.etapa)?.[1] })),
    pago: { hojeQtd: 3, hojeValor: pagos.slice(0, 3).reduce((s, x) => s + x.valor, 0), mesQtd: pagos.length, mesValor: pagos.reduce((s, x) => s + x.valor, 0) },
    importadoEm: new Date(Date.now() - 40 * 60e3).toISOString(),
  };
}

function esteiraExemplo(etapa?: Etapa): Esteira {
  const etapas = ETAPAS_NOMES.map(([id, nome]) => {
    const l = itensExemplo.filter((x) => x.etapa === id);
    return { id, nome, total: l.length, atrasados: l.filter((x) => x.atrasado).length, prazoH: FINAIS.includes(id) ? null : 24 };
  });
  const e = etapa ?? [...etapas].filter((x) => !FINAIS.includes(x.id)).sort((a, b) => b.atrasados - a.atrasados || b.total - a.total)[0].id;
  const fila = itensExemplo.filter((x) => x.etapa === e).sort((a, b) => (FINAIS.includes(e) ? a.horas - b.horas : b.horas - a.horas));
  return { etapas, etapa: e, fila, importadoEm: new Date(Date.now() - 40 * 60e3).toISOString() };
}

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
  async esteira(etapa?: Etapa): Promise<Esteira> { await espera(); return esteiraExemplo(etapa); },
  async origemReversao(_cpf: string, _contrato: string): Promise<OrigemReversao> {
    await espera(200);
    return { motivos: { POLITICA_CREDITO: "política de crédito", NAO_ME_PERTURBE: "Não Me Perturbe", SRCC: "SRCC", OUTRA_TRAVA: "outra trava cadastral" },
      assessor: "ELLEN", estabelecimento: "LOJA CENTRO", banco: "BRB" };
  },
  async gestao(): Promise<Gestao> { await espera(); return gestaoExemplo(); },
  async anexar(_cpf: string, _tipo: string, _arquivos: ArquivoEnvio[]): Promise<{ ok: boolean; mensagem?: string }> { await espera(600); return { ok: true }; },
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
  esteira: (etapa) => chamar(`/esteira${etapa ? `?etapa=${etapa}` : ""}`),
  gestao: () => chamar("/gestao"),
  origemReversao: (cpf, contrato) => chamar(`/reversao/${cpf}?contrato=${encodeURIComponent(contrato)}`),
  anexar: async (cpf, tipo, arquivos) => chamar(`/ficha/${cpf}/documentos`, { tipo, arquivos: await Promise.all(arquivos.map(paraBase64)) }),
};

export const apiMesa = MODO_REAL ? real : exemplo;

/** Sala de vídeo do atendimento (16/12): Google Meet da conta paga do time, que grava na nuvem.
 *  meet.google.com/new cria a reunião na conta logada no navegador de quem atende; nenhum dado do cliente vai na URL. */
export function salaVideo() {
  return "https://meet.google.com/new";
}
