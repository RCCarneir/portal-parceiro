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
  | "VALIDACAO" | "DIGITACAO" | "AUMENTO" | "ASSINATURA" | "ASSINADO" | "TEIMOSINHA" | "DESBLOQUEIO" | "RETORNO_INSS" | "RETORNO_CIP" | "AVERBACAO" | "PORTABILIDADE"
  | "REFIN_PORTA" | "ANUENCIA" | "PENDENCIA" | "REVERSAO" | "REVISAR" | "PAGO" | "CANCELADO" | "DESISTENCIA" | "RECUSADO";
export const FINAIS: Etapa[] = ["PAGO", "CANCELADO", "DESISTENCIA", "RECUSADO"];
/** Fora do trabalho do dia: finais e "Parados para revisar" (sem prazo, não contam no em andamento). */
export const FORA: Etapa[] = [...FINAIS, "REVISAR"];

/** Próximos status que o time pode marcar (18/12, lógica do Panorama). Igual ao motor; no modo real vem pronto em `proximas`. */
const ABERTAS: Etapa[] = ["VALIDACAO", "DIGITACAO", "ASSINATURA", "AUMENTO", "ASSINADO", "TEIMOSINHA", "RETORNO_INSS", "RETORNO_CIP", "AVERBACAO", "PORTABILIDADE", "REFIN_PORTA", "PENDENCIA", "REVERSAO"];
const PROXIMAS: Partial<Record<Etapa, Etapa[]>> = {
  VALIDACAO: ["DIGITACAO", "PENDENCIA"], DIGITACAO: ["ASSINATURA", "TEIMOSINHA", "PENDENCIA"], AUMENTO: ["RETORNO_INSS", "AVERBACAO", "PENDENCIA"], ASSINATURA: ["ASSINADO", "AUMENTO", "RETORNO_INSS", "RETORNO_CIP", "TEIMOSINHA", "PENDENCIA"],
  ASSINADO: ["RETORNO_CIP", "RETORNO_INSS", "PENDENCIA"],
  TEIMOSINHA: ["RETORNO_INSS", "ASSINATURA", "PENDENCIA"],
  RETORNO_INSS: ["AVERBACAO", "PENDENCIA"], RETORNO_CIP: ["PORTABILIDADE", "PENDENCIA"],
  AVERBACAO: ["PAGO", "PENDENCIA"], PORTABILIDADE: ["REFIN_PORTA", "PENDENCIA"],
  REFIN_PORTA: ["PAGO", "PENDENCIA"],
  PENDENCIA: ABERTAS.filter((k) => k !== "PENDENCIA"), REVERSAO: ["VALIDACAO"],
};
export function proximas(et: Etapa): Etapa[] {
  const p = PROXIMAS[et];
  return p ? [...p, ...(["CANCELADO", "DESISTENCIA", "RECUSADO"] as Etapa[]).filter((k) => k !== et)] : ABERTAS;
}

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
  proximas?: Etapa[];
  alerta?: string;          // ex.: "Recusa no Panorama em 17/12"
  faxina?: "RECUSA" | "MOTOR" | "PARADO";
  marcadoPor?: string;      // status marcado na Mesa (vale até o Panorama trazer tarefa mais nova)
  pegoNaMesa?: boolean;     // back office pegou o pedido na Mesa
  diasUteis?: number;       // Retorno INSS e CIP: prazo em dias úteis
  resumo?: string;          // 20/12: composição do pedido e a soma (novo + troco da portabilidade)
  rotina?: { desbloqueado?: boolean; anuencia?: boolean };   // conferências marcadas no contrato
  previsaoInss?: boolean;     // 21/12: data do INSS (followup_averbacao), até o time colocar outra
  ajustes?: AjustesContrato & { por?: string; em?: string; troco?: number | null };   // 28/12: valores ajustados na Mesa
  valorOrigem?: number;       // valor antes do ajuste (Panorama/motor)
  linkAssinatura?: string;    // 28/12: link de assinatura colocado na Mesa (vai para o acesso do cliente)
  linkPor?: string;
  linkFonte?: string;         // 29/12: Mesa (colado pelo time) ou de onde a digitação gravou (painel, Facta, Soma, QI)
  previsaoPadrao?: boolean;   // Aumento: 20/01 seguinte à entrada, até o time colocar outra data
  rotinaCobrar?: boolean;
  rotinaConferir?: boolean;   // etapa de retorno em diante com marcação faltando (conta no alerta da etapa)   // passou de D+1 na etapa sem as marcações (etapas de retorno em diante)
  previsao?: string;        // AAAA-MM-DD: liberação prevista (Teimosinha IN100, desbloqueio informado no 135)
  previsaoAviso?: string | null;
  semPrevisao?: boolean;    // Teimosinha sem data de liberação   // "Libera amanhã", "Libera hoje", "Liberou em dd/mm: conferir"
}

export interface Faxina { recusados: number; motor: number; revisar: number; alertas: number }

export interface ItemPago extends ItemEsteira { comissaoRecebida: boolean; baixa: { por: string; em: string; obs: string } | null }
export interface Financeiro { fila: ItemPago[]; baixados: ItemPago[]; totalFila: number }

export interface Esteira {
  etapas: { id: Etapa; nome: string; total: number; atrasados: number; prazoH?: number | null; prazoDiasUteis?: number | null;
    semDesbloqueio?: number; semAnuencia?: number }[];   // 19/12: alerta da etapa (marcações que faltam)
  etapa: Etapa;
  fila: ItemEsteira[];
  importadoEm?: string | null;
  faxina?: Faxina;
  financeiro?: number;
  pedidosNovos?: number;     // entraram em Pedido nas últimas 24 h
  previsoesHoje?: number;    // contratos que liberam hoje ou amanhã
  previsoesHojeValor?: number;   // 21/12: valor desses contratos
  liberacaoConferir?: number;    // 21/12: teimosinha/aguardar liberação sem data ou com data passada
  pedidosSemDono?: number;
}

/** Carteira do teimosinha e do "aguardar liberação" (21/12) e fila de demandas do back office (mesa_parados). */
export interface ItemLiberacao { chave: string; cpf: string; nome: string; banco: string; tabela?: string; valor: number; status: string; responsavel?: string;
  previsao?: string | null; previsaoInss?: boolean; horas?: number; desde?: string }
export interface Liberacao {
  grupos: { id: "VIVO" | "SEM_DATA" | "PASSADA" | "ANTIGO"; nome: string; acao: string; qtd: number; valor: number; itens: ItemLiberacao[] }[];
  demandas: { arquivo: string; geradoEm?: string | null; itens: { chave: string; cpf: string; nome: string; banco: string; valor: number; etapa: string; status: string; dias: string; ticket: string; motivo: string }[] };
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

export interface DocumentoFicha { id?: number; arquivo?: boolean; tipo: string; status: string; leitura: string; em: string }

/** Dados para digitação (19/12): escondidos até o clique; cada abertura fica registrada na linha do tempo. */
export interface GrupoCampos { titulo: string; campos: { rotulo: string; valor: string }[]; linhas?: GrupoCampos[] }   // linhas: um contrato por linha (20/12)
export interface DadosDigitacao { grupos: GrupoCampos[]; faltam?: string[] }

export interface EventoFicha { quando: string; tipo: "STATUS" | "MENSAGEM" | "LIGACAO" | "VIDEO" | "NOTA" | "DOCUMENTO" | "TAREFA"; texto: string; quem?: string }

export interface Ficha {
  cpf: string;
  nome: string;
  nomeInss?: string;         // nome do benefício (birô/consulta ou extrato lido)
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
  whatsapp?: { telefone: string; ticket: string | null };   // 24/12 (motor v40-mesa): número e ticket da conversa na Lansip
  toques?: { quando: string; tipo: string; rotulo: string }[];   // 21/12: toques da rotina já enviados (zap_envios_log)
  esteira: ItemEsteira[];
  documentos: DocumentoFicha[];
  propostas?: GrupoCampos[];   // 19/12: o que o cliente pediu e as ofertas (novo, portabilidade por contrato, aumento)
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
  { cpf: "41700000802", nome: "Celina Prado" },   // exemplo: vários pedidos de uma vez (novo + 8 portabilidades + aumento)
];
const T = (id: number, tipo: TipoTarefa, titulo: string, quando: string, ci: number, statusCaso: StatusCaso, origem: "MOTOR" | "MANUAL" = "MANUAL", setor: Setor = "BACK_OFFICE", responsavel = "Maiara"): Tarefa =>
  ({ id: `T${id}`, tipo, titulo, quando, responsavel, setor, origem, feita: false, cliente: CLIENTES[ci], statusCaso });

let tarefasExemplo: Tarefa[] = [
  T(90, "RETORNO", "Montar o pedido: novo, portabilidades e aumento", hoje(10, 30), 6, "ACEITOU"),
  T(1, "DESBLOQUEIO", "Assinou ontem; falta desbloqueio no Meu INSS", hoje(9, 0, -1), 2, "DESBLOQUEIO", "MOTOR"),
  T(2, "RETORNO", "Ligar: confirmar portabilidade + refin", hoje(11, 27), 0, "ACEITOU"),
  T(3, "DOCUMENTO", "Extrato recusado (não é de hoje); pedir novo", hoje(13, 15), 1, "PENDENCIA_DOCUMENTOS", "MOTOR"),
  T(4, "ANALISE", "Proposta voltou do banco: conferir troco", hoje(14, 6), 3, "ANALISANDO_PROPOSTA", "MOTOR"),
  T(5, "ANUENCIA", "Averbado; cliente precisa confirmar em \"Confirmar Empréstimo\"", hoje(14, 34), 4, "ANUENCIA", "MOTOR"),
  T(6, "RETORNO", "Fechamento: ofertar novamente", hoje(20, 1), 5, "NAO_ACEITOU", "MANUAL", "VENDAS", "Ellen"),
  T(7, "PAGAMENTO", "PG previsto (porta)", hoje(12, 49, 3), 0, "ANUENCIA", "MOTOR"),
  T(8, "RETORNO", "Ofertar novamente", hoje(14, 22, 5), 1, "SEM_LIMITE", "MANUAL", "VENDAS", "Ellen"),
  T(10, "RETORNO", "Ligar depois das 15h: fechar com o filho", hoje(15, 30), 3, "ANALISANDO_PROPOSTA", "MANUAL", "VENDAS", "Juliana Scopel"),
  T(11, "RETORNO", "Ofertar novamente o aumento", hoje(10, 0, 1), 5, "NAO_ACEITOU", "MANUAL", "VENDAS", "Juliana Scopel"),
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
    esteira: (() => { const l = itensAtuais().filter((x) => x.cpf === c.cpf); return [...l.filter((x) => x.etapa === "REVERSAO").slice(0, 1),
      ...l.filter((x) => !FINAIS.includes(x.etapa) && x.etapa !== "REVERSAO").sort((a, b) => Number(!!b.rotina) - Number(!!a.rotina)).slice(0, 2), ...l.filter((x) => FINAIS.includes(x.etapa)).slice(0, 2)]
      .map((x) => ({ ...x, etapaNome: NOME_ETAPA[x.etapa] })); })(),
    documentos: [
      { id: 1, arquivo: true, tipo: "EXTRATO", status: "OCR_OK", leitura: "OK", em: hoje(16, 20, -1) },
      { id: 2, arquivo: true, tipo: "RG_FRENTE", status: "RECEBIDO", leitura: "", em: hoje(16, 22, -1) },
    ],
    propostas: [
      { titulo: "Novo · FACTA", campos: [{ rotulo: "Pedido", valor: "OP-1220 · PEDIDO_RECEBIDO · Composicao" }, { rotulo: "Proposta", valor: "#660 · COLETA_PENDENTE" },
        { rotulo: "Coleta pela LLM", valor: "ABERTA · faltam: FORMATO:orgao_emissor" }, { rotulo: "Banco · tabela", valor: "FACTA · FACTA INSS NOVO > SMART 2 > DIGITAL" },
        { rotulo: "Valor", valor: "R$ 6.094,97" }, { rotulo: "Prazo", valor: "96x" }, { rotulo: "Parcela", valor: "R$ 143,25" }, { rotulo: "Taxa a.m.", valor: "1.85%" },
        { rotulo: "Cliente pediu", valor: "R$ 6.000,00 em 96x" }] },
      { titulo: "Portabilidade 1 · 041 BANRISUL → QI TECH", campos: [{ rotulo: "Banco proponente · tabela", valor: "QI TECH · NOSSA FINTECH INSS > PORT + REFIN - 1,85%" },
        { rotulo: "Taxa a.m.", valor: "1.85%" }, { rotulo: "Contrato portado", valor: "00000000000011747158" }, { rotulo: "Banco portado", valor: "041 BANRISUL" },
        { rotulo: "Saldo de quitação", valor: "R$ 10.508,63" }, { rotulo: "Parcela atual", valor: "R$ 424,10" }, { rotulo: "Pagas / em aberto", valor: "51 / 33" },
        { rotulo: "Novo prazo", valor: "84x" }, { rotulo: "Valor do crédito", valor: "R$ 17.138,12" }, { rotulo: "Troco", valor: "R$ 6.629,49" }, { rotulo: "Benefício", valor: "2000765526" }] },
      { titulo: "Portabilidade 2 · 254 PARANÁ BANCO → QI TECH", campos: [{ rotulo: "Banco proponente · tabela", valor: "QI TECH · NOSSA FINTECH INSS > PORT + REFIN - 1,85%" },
        { rotulo: "Taxa a.m.", valor: "1.85%" }, { rotulo: "Contrato portado", valor: "254879631" }, { rotulo: "Banco portado", valor: "254 PARANÁ BANCO" },
        { rotulo: "Saldo de quitação", valor: "R$ 3.871,57" }, { rotulo: "Parcela atual", valor: "R$ 121,27" }, { rotulo: "Pagas / em aberto", valor: "38 / 46" },
        { rotulo: "Novo prazo", valor: "96x" }, { rotulo: "Valor do crédito", valor: "R$ 6.154,18" }, { rotulo: "Troco", valor: "R$ 2.282,61" }, { rotulo: "Benefício", valor: "2000765526" }] },
    ],
    pedidos: [{ protocolo: "CC-000123", status: "Em validação", valor: 7000, prazo: 84, parceiro: "Venda própria" }],
    toques: [{ quando: hoje(10, 5, 0), tipo: "REGUAPED_LIBERACAO", rotulo: "Mesa · liberação" }, { quando: hoje(9, 10, -2), tipo: "ATLAS_IN100_D89", rotulo: "IN100 · véspera (89 dias)" }],
    linhaDoTempo: [
      { quando: hoje(11, 30, 0), tipo: "MENSAGEM", texto: "Confirmação da portabilidade + refin enviada; cliente respondeu \"Pode mandar\"", quem: "Ellen" },
      { quando: hoje(11, 32, 0), tipo: "MENSAGEM", texto: "Cliente: Pode mandar, quero com o troco", quem: "WhatsApp" },
      { quando: hoje(11, 25, 0), tipo: "MENSAGEM", texto: "Enviada: Seu Ivanildo, a portabilidade do Banrisul libera R$ 6.629,49 de troco e a parcela continua R$ 424,10. Posso seguir?", quem: "WhatsApp" },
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

const ETAPAS_NOMES: [Etapa, string][] = [["VALIDACAO", "Pedido"], ["DIGITACAO", "Digitação"], ["ASSINATURA", "Assinatura"], ["AUMENTO", "Aumento (margem complementar)"], ["ASSINADO", "Assinado, aguardando CIP"], ["TEIMOSINHA", "Teimosinha IN100"],
  ["RETORNO_INSS", "Retorno INSS"], ["RETORNO_CIP", "Retorno CIP"], ["AVERBACAO", "Averbação"], ["PORTABILIDADE", "Averbação da portabilidade"],
  ["REFIN_PORTA", "Refin da portabilidade"], ["PENDENCIA", "Pendência"], ["REVERSAO", "Reversão"],
  ["PAGO", "Pago"], ["CANCELADO", "Cancelado"], ["DESISTENCIA", "Desistência"], ["RECUSADO", "Recusado"]];
export const NOME_ETAPA = Object.fromEntries(ETAPAS_NOMES) as Record<Etapa, string>;
const BANCOS_EX = ["BRB", "FACTA", "C6", "PAN", "Daycoval"];
const STATUS_EX: Record<Etapa, string[]> = {
  VALIDACAO: ["VALIDAÇÃO"], DIGITACAO: ["DIGITAÇÃO CONSIGNADO DIGITAL", "DIGITADO EM ANDAMENTO DIGITAL"],
  ASSINATURA: ["AGUARDANDO ASSINATURA DIGITAL", "ASSINATURA PENDENTE 2"], ASSINADO: ["ASSINADO, AG IR PARA CIP"], AUMENTO: ["MARGEM COMPLEMENTAR (DIGITAL)"], TEIMOSINHA: ["DIGITADO TEIMOSINHA IN 100 OU 60 DIAS"], DESBLOQUEIO: ["PENDENCIA DESBLOQUEIO", "AGUARDANDO RESULTADO DESBLOQUEIO"],
  RETORNO_INSS: ["AGUARDANDO RETORNO INSS DIGITAL"], RETORNO_CIP: ["AGUARDANDO RETORNO DA CIP DIGITAL"], AVERBACAO: ["CONTRATO AVERBADO DIGITAL"],
  PORTABILIDADE: ["PORTABILIDADE", "AGUARDANDO AVERBAÇÃO DA PORTABILIDADE DIGITAL"], REFIN_PORTA: ["AGUARDANDO AVERBAÇÃO DA REFIN DA PORTABILIDAD"],
  ANUENCIA: ["FORMALIZADO"], PENDENCIA: ["PENDENCIA DE DOCUMENTOS", "DADOS CADASTRAIS DIVIRGENTES"], REVERSAO: ["RE-ANALISE / REVERSÃO"],
  REVISAR: ["DIGITADO TEIMOSINHA IN 100 OU 60 DIAS"],
  PAGO: ["PAGO DIGITAL"], CANCELADO: ["CANCELADO"], DESISTENCIA: ["DESISTENCIA"], RECUSADO: ["Recusa no Panorama em 23/10 (DIGITADO TEIMOSINHA IN 100 OU 60 DIAS)"],
};
// rotina (19/12): opção geral em toda etapa aberta depois do Pedido; cobrança D+1 só nas etapas de retorno em diante
const ROTINA_EX: Partial<Record<Etapa, ("desbloqueado" | "anuencia")[]>> = Object.fromEntries(
  ABERTAS.filter((e) => e !== "VALIDACAO" && e !== "REVERSAO").map((e) => [e, ["desbloqueado", "anuencia"]]));
const ROTINA_COBRAR: Etapa[] = ["RETORNO_INSS", "RETORNO_CIP", "AVERBACAO", "PORTABILIDADE", "REFIN_PORTA"];
const cobrarRotina = (it: ItemEsteira) => !!it.rotina && ROTINA_COBRAR.includes(it.etapa) && it.horas >= 24 && Object.values(it.rotina).some((v) => !v);
const rotinaExemplo: Record<string, { desbloqueado?: boolean; anuencia?: boolean }> = {};
const previsaoExemplo: Record<string, string> = {};
function avisoPrevisao(data: string): string | null {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const falta = Math.round((new Date(data + "T00:00").getTime() - h.getTime()) / 864e5);
  return falta === 1 ? "Libera amanhã" : falta === 0 ? "Libera hoje" : falta < 0 ? `Liberou em ${data.slice(8, 10)}/${data.slice(5, 7)}: conferir` : null;
}
const AUMENTO_EX = `${new Date().getMonth() === 0 && new Date().getDate() <= 20 ? new Date().getFullYear() : new Date().getFullYear() + 1}-01-20`;
const itensExemplo: ItemEsteira[] = ETAPAS_NOMES.flatMap(([et], i) =>
  Array.from({ length: [5, 9, 3, 7, 2, 4, 4, 2, 3, 2, 3, 3, 2, 3, 12, 4, 1, 2][i] }, (_, j) => {
    const c = CLIENTES[(i + j) % CLIENTES.length];
    const horas = et === "REVISAR" ? 24 * (95 + j * 20) : ((i * 7 + j * 13) % 60) + 0.5;
    return { chave: `E${i}-${j}`, etapa: et, status: STATUS_EX[et][j % STATUS_EX[et].length], cpf: c.cpf, nome: c.nome,
      banco: BANCOS_EX[(i + j) % BANCOS_EX.length], tabela: j % 2 ? "PORT + REFIN 84" : "NOVO 96", valor: 3500 + ((i * 1300 + j * 700) % 9000),
      contrato: `${700000 + i * 100 + j}`, responsavel: et === "VALIDACAO" && j < 3 ? "" : ["Maiara", "Ellen", "Rafael"][(i + j) % 3], desde: new Date(Date.now() - horas * 3600e3).toISOString(),
      horas, atrasado: !FORA.includes(et) && et !== "TEIMOSINHA" && et !== "AUMENTO" && horas > 24, semPrevisao: et === "TEIMOSINHA" || undefined, ...(et === "AUMENTO" ? { previsao: AUMENTO_EX, previsaoPadrao: true, previsaoAviso: avisoPrevisao(AUMENTO_EX) } : {}), origem: et === "ANUENCIA" || et === "DESISTENCIA" || et === "VALIDACAO" ? "MOTOR" : "PANORAMA",
      proximas: proximas(et), ...(ROTINA_EX[et] ? { rotina: Object.fromEntries(ROTINA_EX[et]!.map((k) => [k, rotinaExemplo[`E${i}-${j}`]?.[k] ?? false])) } : {}),
      ...(et === "RETORNO_INSS" || et === "RETORNO_CIP" || et === "ASSINADO" ? { diasUteis: Math.floor(horas / 24) } : {}), alerta: et === "RETORNO_INSS" && j === 0 ? "Recusa no Panorama em 17/12" : undefined,
      faxina: et === "REVISAR" ? "PARADO" : et === "RECUSADO" ? "RECUSA" : undefined,
      ...(et === "VALIDACAO" && j === 0 ? { status: "PEDIDO_RECEBIDO · Composicao", origem: "MOTOR", banco: "FACTA", tabela: "FACTA INSS NOVO > SMART 2 > DIGITAL", valor: 15007.07,
        resumo: "Novo FACTA R$ 6.094,97 + Portabilidade BANRISUL troco R$ 6.629,49 + Portabilidade PARANÁ BANCO troco R$ 2.282,61 = R$ 15.007,07" } : {}) } as ItemEsteira;
  }));
const baixasExemplo: Record<string, { por: string; em: string; obs: string }> = {};
const marcadosExemplo: Record<string, { etapa: Etapa; motivo: string }> = {};
const pegosExemplo: Record<string, string> = {};
function comMarcas(it: ItemEsteira): ItemEsteira {
  if (previsaoExemplo[it.chave] !== undefined) {
    const pv = previsaoExemplo[it.chave];
    it = pv ? { ...it, previsaoPadrao: undefined, previsao: pv, previsaoAviso: avisoPrevisao(pv), semPrevisao: undefined, atrasado: avisoPrevisao(pv) ? it.atrasado : false }
      : { ...it, previsao: undefined, previsaoAviso: undefined, semPrevisao: it.etapa === "TEIMOSINHA" || undefined, ...(it.etapa === "AUMENTO" ? { previsao: AUMENTO_EX, previsaoPadrao: true } : {}) };
  }
  if (it.rotina && rotinaExemplo[it.chave]) it = { ...it, rotina: { ...it.rotina, ...rotinaExemplo[it.chave] } };
  if (linksExemplo[it.chave] !== undefined) it = { ...it, linkAssinatura: linksExemplo[it.chave] || undefined, linkPor: linksExemplo[it.chave] ? "Você" : undefined };
  const aj = ajustesExemplo[it.chave];
  if (aj && Object.keys(aj).length) {
    const troco = aj.creditoTotal && aj.saldoDevedor ? Math.round((aj.creditoTotal - aj.saldoDevedor) * 100) / 100 : null;
    const novo = troco ?? aj.creditoTotal;
    it = { ...it, ajustes: { ...aj, troco, por: "Você", em: new Date().toISOString() }, ...(novo ? { valor: novo, valorOrigem: it.valor } : {}) };
  }
  if (it.rotina) it = { ...it, rotinaCobrar: cobrarRotina(it) || undefined,
    rotinaConferir: (ROTINA_COBRAR.includes(it.etapa) && Object.values(it.rotina).some((v) => !v)) || undefined };
  const m = marcadosExemplo[it.chave];
  const dono = pegosExemplo[it.chave];
  if (dono !== undefined) it = { ...it, responsavel: dono, pegoNaMesa: !!dono };
  if (!m) return it;
  return { ...it, etapa: m.etapa, status: `${NOME_ETAPA[m.etapa]} (marcado na Mesa${m.motivo ? `, ${m.motivo}` : ""})`, horas: 0, atrasado: false,
    alerta: undefined, marcadoPor: "Você", proximas: proximas(m.etapa), etapaNome: NOME_ETAPA[m.etapa] };
}
const itensAtuais = () => itensExemplo.map(comMarcas);

function gestaoExemplo(): Gestao {
  const itensExemplo = itensAtuais();
  const abertos = itensExemplo.filter((x) => !FORA.includes(x.etapa));
  const quadro = new Map<string, Gestao["quadro"][number]>();
  for (const it of abertos) {
    const q = quadro.get(it.responsavel) ?? { responsavel: it.responsavel, etapas: {}, total: 0, atrasados: 0 };
    const c = q.etapas[it.etapa] ?? { total: 0, atrasados: 0 };
    c.total++; c.atrasados += it.atrasado ? 1 : 0; q.etapas[it.etapa] = c; q.total++; q.atrasados += it.atrasado ? 1 : 0;
    quadro.set(it.responsavel, q);
  }
  const pagos = itensExemplo.filter((x) => x.etapa === "PAGO");
  return {
    etapas: ETAPAS_NOMES.filter(([k]) => !FORA.includes(k)).map(([id, nome]) => ({ id, nome })),
    quadro: [...quadro.values()].sort((a, b) => b.total - a.total),
    fluxo: ETAPAS_NOMES.filter(([k]) => !FORA.includes(k)).map(([id, nome], i) => {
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
  const itensExemplo = itensAtuais();
  const etapas = ETAPAS_NOMES.map(([id, nome]) => {
    const l = itensExemplo.filter((x) => x.etapa === id);
    const uteis = id === "RETORNO_INSS" ? 1 : id === "RETORNO_CIP" ? 5 : id === "ASSINADO" ? 2 : null;
    const conf = l.filter((x) => x.rotinaConferir);
    return { id, nome, total: l.length, atrasados: l.filter((x) => x.atrasado).length,
      ...(conf.length ? { semDesbloqueio: conf.filter((x) => !x.rotina?.desbloqueado).length, semAnuencia: conf.filter((x) => !x.rotina?.anuencia).length } : {}), prazoH: FORA.includes(id) || uteis || id === "TEIMOSINHA" || id === "AUMENTO" ? null : 24, prazoDiasUteis: uteis };
  });
  const e = etapa ?? [...etapas].filter((x) => !FORA.includes(x.id)).sort((a, b) => b.atrasados - a.atrasados || b.total - a.total)[0].id;
  const fila = itensExemplo.filter((x) => x.etapa === e).sort((a, b) => (FINAIS.includes(e) ? a.horas - b.horas : b.horas - a.horas));
  return { etapas, etapa: e, fila, importadoEm: new Date(Date.now() - 40 * 60e3).toISOString(),
    faxina: { recusados: 15, motor: 1, revisar: 0, alertas: 8 }, financeiro: financeiroExemplo().fila.length,
    previsoesHoje: itensExemplo.filter((x) => x.previsaoAviso === "Libera amanhã" || x.previsaoAviso === "Libera hoje").length,
    previsoesHojeValor: itensExemplo.filter((x) => x.previsaoAviso === "Libera amanhã" || x.previsaoAviso === "Libera hoje").reduce((a, b) => a + b.valor, 0),
    liberacaoConferir: itensExemplo.filter((x) => x.etapa === "TEIMOSINHA" && !x.previsao).length,
    pedidosNovos: itensExemplo.filter((x) => x.etapa === "VALIDACAO" && x.horas < 24).length,
    pedidosSemDono: itensExemplo.filter((x) => x.etapa === "VALIDACAO" && !x.responsavel).length };
}

function financeiroExemplo(): Financeiro {
  const pagos: ItemPago[] = itensAtuais().filter((x) => x.etapa === "PAGO").map((x, i) => ({ ...x, comissaoRecebida: i % 4 === 3, baixa: baixasExemplo[x.chave] ?? null }));
  const fila = pagos.filter((p) => !p.comissaoRecebida && !p.baixa).sort((a, b) => b.horas - a.horas);
  return { fila, baixados: pagos.filter((p) => p.comissaoRecebida || p.baixa), totalFila: fila.reduce((s, p) => s + p.valor, 0) };
}

const exemplo = {
  async tarefas(): Promise<Tarefa[]> { await espera(); return tarefasExemplo.map((t) => ({ ...t })); },
  async ficha(cpf: string): Promise<Ficha> { await espera(); return fichaExemplo(cpf); },
  async concluir(id: string) { await espera(150); tarefasExemplo = tarefasExemplo.map((t) => (t.id === id ? { ...t, feita: true } : t)); return { ok: true }; },
  async agendar(t: { cpf: string; tipo: TipoTarefa; titulo: string; quando: string; setor?: Setor; responsavel?: string }) {
    await espera(150);
    const c = CLIENTES.find((x) => x.cpf === t.cpf) ?? { cpf: t.cpf, nome: "Cliente" };
    tarefasExemplo = [...tarefasExemplo, { id: `T${Date.now()}`, tipo: t.tipo, titulo: t.titulo, quando: t.quando, responsavel: t.responsavel ?? "Maiara",
      setor: t.setor ?? "BACK_OFFICE", origem: "MANUAL", feita: false, cliente: c, statusCaso: tarefasExemplo.find((x) => x.cliente.cpf === t.cpf)?.statusCaso ?? "ANALISANDO_PROPOSTA" }];
    return { ok: true };
  },
  async marcar(cpf: string, marcas: Ficha["marcas"]) { await espera(150); marcasExemplo[cpf] = marcas; return { ok: true }; },
  async mudarStatus(cpf: string, status: StatusCaso) {
    await espera(150); tarefasExemplo = tarefasExemplo.map((t) => (t.cliente.cpf === cpf ? { ...t, statusCaso: status } : t)); return { ok: true };
  },
  async registrar(_cpf: string, _tipo: EventoFicha["tipo"], _texto: string) { await espera(100); return { ok: true }; },
  async esteira(etapa?: Etapa): Promise<Esteira> { await espera(); return esteiraExemplo(etapa); },
  async marcarStatus(chave: string, etapa: Etapa, motivo: string) { await espera(150); marcadosExemplo[chave] = { etapa, motivo }; return { ok: true }; },
  async previsao(chave: string, data: string) { await espera(150); previsaoExemplo[chave] = data; return { ok: true }; },
  async rotina(chave: string, marcas: { desbloqueado?: boolean; anuencia?: boolean }) { await espera(150); rotinaExemplo[chave] = { ...rotinaExemplo[chave], ...marcas }; return { ok: true }; },
  async ajustes(chave: string, a: AjustesContrato) { await espera(150); ajustesExemplo[chave] = a; return { ok: true }; },
  async link(chave: string, link: string) { await espera(150); linksExemplo[chave] = link; return { ok: true }; },
  async llm(): Promise<EstadoLlm> { await espera(100); return { estado: "LIGADA", lidoEm: new Date().toISOString() }; },
  async tabelasNovo(_cpf: string): Promise<TabelasNovo> {
    await espera(300);
    const o = (prazo: number, banco: string, tabela: string, cid: number, valor: number, doMotor: boolean, vmax: number | null = null): OpcaoTabela =>
      ({ prazo, banco, tabela, config_id: cid, coeficiente: 0.0228, valor_max: valor, parcela_max: Math.round(valor * 0.0228 * 100) / 100, valor_min_tabela: 500, valor_max_tabela: vmax, doMotor });
    return { ok: true, analise_id: 191378, em: new Date().toISOString().slice(0, 19), ofertas: [
      o(108, "ICRED", "NORMAL 108", 503, 5000, true), o(108, "FACTA", "SMART 2", 501, 4880, false), o(108, "FACTA", "SMART 3 · até 4.500", 502, 4880, false, 4500),
      o(96, "FACTA", "SMART 2", 501, 4700, true), o(84, "C6", "INSS NORMAL", 505, 4400, true)] };
  },
  async digitar(chave: string, o: OpcoesDigitar): Promise<RespostaDigitar> {
    await espera(600);
    return o.confirmar ? { codigo: 200, ok: true, simulavel: false, proposta: 660, confirmado: true, podeConfirmar: true, resposta: { ok: true, status: "DIGITADA", contrato: "123456" } }
      : { codigo: 200, ok: true, simulavel: true, proposta: 660, confirmado: false, podeConfirmar: true, resposta: { ok: true, status: "SIMULAVEL", veredito: "SIMULAVEL", nota: 72, pede: "documento_conferido" } };
  },
  async desfazer(chave: string): Promise<{ ok: boolean; voltouPara: string }> { await espera(150); delete marcadosExemplo[chave]; return { ok: true, voltouPara: "o status anterior" }; },
  async pegar(chave: string, soltar = false) { await espera(150); pegosExemplo[chave] = soltar ? "" : "Você"; return { ok: true }; },
  async financeiro(): Promise<Financeiro> { await espera(); return financeiroExemplo(); },
  async liberacao(): Promise<Liberacao> {
    await espera();
    const l = itensAtuais().filter((x) => x.etapa === "TEIMOSINHA").map((x) => ({ chave: x.chave, cpf: x.cpf, nome: x.nome, banco: x.banco, tabela: x.tabela, valor: x.valor, status: x.status, responsavel: x.responsavel, previsao: x.previsao, previsaoInss: x.previsaoInss }));
    const hojeS = new Date().toISOString().slice(0, 10);
    const G = (id: Liberacao["grupos"][number]["id"], nome: string, acao: string, it: ItemLiberacao[]) => ({ id, nome, acao, qtd: it.length, valor: it.reduce((a, b) => a + b.valor, 0), itens: it });
    const ant: ItemLiberacao[] = [{ chave: "E47034", cpf: CLIENTES[0].cpf, nome: "", banco: "PAN", valor: 3100, status: "AGUARDAR LIBERAÇÃO PARA DIGITAÇÃO", desde: "2017-05-02T10:00:00" }];
    return { grupos: [G("VIVO", "Com liberação futura", "Follow até a data", l.filter((x) => x.previsao && x.previsao >= hojeS)),
      G("SEM_DATA", "Sem data de liberação", "Back office informa a data", l.filter((x) => !x.previsao)),
      G("PASSADA", "Data passada ou errada", "Back office confirma se cancelou ou se já dá para digitar", l.filter((x) => x.previsao && x.previsao < hojeS)),
      G("ANTIGO", "Antigos (antes de 2020) abertos no Panorama", "Back office encerra no Panorama", ant)],
      demandas: { arquivo: "mesa_parados_1221.csv", geradoEm: new Date().toISOString(), itens: l.slice(0, 2).map((x, i) => ({ chave: x.chave, cpf: x.cpf, nome: x.nome, banco: x.banco, valor: x.valor,
        etapa: "TEIMOSINHA", status: x.status, dias: String(60 + i), ticket: "", motivo: "Teimosinha: confirmar a previsão de liberação" })) } };
  },
  async baixa(chave: string, obs: string) { await espera(150); baixasExemplo[chave] = { por: "Você", em: new Date().toISOString(), obs }; return { ok: true }; },
  async origemReversao(_cpf: string, _contrato: string): Promise<OrigemReversao> {
    await espera(200);
    return { motivos: { POLITICA_CREDITO: "política de crédito", NAO_ME_PERTURBE: "Não Me Perturbe", SRCC: "SRCC", OUTRA_TRAVA: "outra trava cadastral" },
      assessor: "ELLEN", estabelecimento: "LOJA CENTRO", banco: "BRB" };
  },
  async gestao(): Promise<Gestao> { await espera(); return gestaoExemplo(); },
  async anexar(_cpf: string, _tipo: string, _arquivos: ArquivoEnvio[]): Promise<{ ok: boolean; mensagem?: string }> { await espera(600); return { ok: true }; },
  async dados(cpf: string): Promise<DadosDigitacao> {
    await espera(250);
    const c = CLIENTES.find((x) => x.cpf === cpf) ?? CLIENTES[0];
    return { grupos: [
      { titulo: "Pessoais", campos: [{ rotulo: "Nome", valor: c.nome }, { rotulo: "CPF", valor: `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` },
        { rotulo: "Nascimento", valor: "05/03/1958" }, { rotulo: "Nome da mãe", valor: "Maria Exemplo" }, { rotulo: "RG", valor: "1234567" }, { rotulo: "Órgão emissor", valor: "SSP" }, { rotulo: "UF do RG", valor: "ES" }] },
      { titulo: "Contato", campos: [{ rotulo: "Telefone", valor: "(27) 99999-0000" }, { rotulo: "E-mail", valor: "cliente@exemplo.com" }] },
      { titulo: "Endereço", campos: [{ rotulo: "CEP", valor: "29100-200" }, { rotulo: "Endereço", valor: "Rua Exemplo" }, { rotulo: "Número", valor: "10" }, { rotulo: "Cidade", valor: "Vila Velha" }, { rotulo: "UF", valor: "ES" }] },
      { titulo: "Benefício", campos: [{ rotulo: "Número do benefício · Aposentadoria por idade", valor: "123.456.789-0" }] },
      { titulo: "Conta do pedido", campos: [{ rotulo: "Banco", valor: "001" }, { rotulo: "Agência", valor: "1234" }, { rotulo: "Conta", valor: "98765-0" }, { rotulo: "Tipo", valor: "Corrente" }] },
    ], faltam: ["bairro", "estado civil", "nome do pai"] };
  },
  /** 24/12: responder o cliente pelo CRM (motor envia pela Lansip, assinado, e marca a conversa como do time). */
  async responder(c: { cpf?: string; chave?: string; texto: string }): Promise<RespostaWhats> {
    await espera(300);
    return { ok: true, enviado: false, modo: "ENSAIO", ticket: "119119", canal: "LP_6805", numeroFinal: "0001", mensagem: `*Você*: ${c.texto}` };
  },
  async busca(q: string): Promise<{ cpf: string; nome: string }[]> { await espera(150); return CLIENTES.filter((c) => c.nome.toLowerCase().includes(q.toLowerCase()) || c.cpf.includes(q.replace(/\D/g, "") || "§")); },
};

export interface EstadoLlm { estado: "LIGADA" | "DESLIGADA" | "NAO_SEI"; lidoEm: string }
export interface OpcaoTabela { prazo: number; banco: string; tabela: string; config_id: number | null; coeficiente: number; valor_max: number;
  parcela_max: number; valor_min_tabela: number | null; valor_max_tabela: number | null; doMotor: boolean }
export interface TabelasNovo { ok: boolean; motivo?: string; analise_id?: number; em?: string; soIletrado?: boolean; ofertas?: OpcaoTabela[] }
export interface OpcoesDigitar { confirmar?: boolean; documento_conferido?: boolean; cliente_informado?: boolean }
export interface RespostaDigitar { codigo: number; ok: boolean; simulavel: boolean; proposta: number; confirmado: boolean; podeConfirmar: boolean; resposta: Record<string, unknown> }
export type AjustesContrato = { creditoTotal?: number; saldoDevedor?: number; parcela?: number; prazo?: number; taxa?: number; carencia?: string };
const ajustesExemplo: Record<string, AjustesContrato> = {};
const linksExemplo: Record<string, string> = {};
export type RespostaWhats = { ok: boolean; enviado: boolean; modo: "ENSAIO" | "1"; ticket: string; canal: string; numeroFinal: string;
  mensagem: string; posse?: string; ultimaDoCliente?: string };
const MOTIVO_RESPOSTA: Record<string, string> = {
  resposta_pelo_crm_desligada: "O envio pelo CRM ainda está desligado. Responda pela Lansip.",
  janela_24h_fechada: "Passou de 24 h da última mensagem do cliente: pela regra do WhatsApp, só modelo aprovado. Use a Lansip.",
  sem_ticket_para_este_cliente: "Não achei o ticket da Lansip deste cliente.",
  sem_conversa: "Não achei a conversa deste cliente.",
  texto_vazio_ou_longo: "Escreva a mensagem (até 3.000 caracteres).",
};
async function responderReal(c: { cpf?: string; chave?: string; texto: string }): Promise<RespostaWhats> {
  const r = await fetch("/api/portal/mesa/whatsapp/responder", {
    method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c),
  });
  if (!r.ok) {
    const d = String(((await r.json().catch(() => ({}))) as { detail?: unknown }).detail ?? "");
    throw new Error(MOTIVO_RESPOSTA[d] ?? (d.startsWith("lansip_nao_aceitou") ? "A Lansip não aceitou o envio. Tente pela Lansip." : "Não foi possível enviar agora."));
  }
  return (await r.json()) as RespostaWhats;
}

export const MOTIVO_DIGITAR: Record<string, string> = {
  digitar_desligado: "O botão Digitar ainda está desligado. Use o painel de operação.",
  digitar_so_ensaio: "Por enquanto a Mesa só faz o ensaio. Para digitar de verdade, use o painel de operação.",
  sem_proposta: "Este pedido ainda não tem proposta para digitar.",
  pedido_encerrado: "Pedido encerrado (reprovado, desistência, cancelado ou pago).",
  aumento_manual: "Pedido só de aumento: a digitação é manual na Facta.",
  so_pedido_do_motor: "Só pedido do painel de operação (OP) é digitado por aqui.",
};
async function digitarReal(chave: string, o: OpcoesDigitar): Promise<RespostaDigitar> {
  const r = await fetch("/api/portal/mesa/esteira/digitar", {
    method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chave, ...o }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(MOTIVO_DIGITAR[String(j?.detail ?? "")] ?? "Não foi possível chamar a digitação agora.");
  return j as RespostaDigitar;
}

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
  marcarStatus: (chave, etapa, motivo) => chamar("/esteira/status", { chave, etapa, motivo }),
  financeiro: () => chamar("/financeiro"),
  liberacao: () => chamar("/liberacao"),
  pegar: (chave, soltar = false) => chamar("/esteira/pegar", { chave, soltar }),
  rotina: (chave, marcas) => chamar("/esteira/rotina", { chave, ...marcas }),
  previsao: (chave, data) => chamar("/esteira/previsao", { chave, data }),
  ajustes: (chave, a) => chamar("/esteira/ajustes", { chave, ...a }),
  desfazer: (chave) => chamar("/esteira/desfazer", { chave }),
  link: (chave, link) => chamar("/esteira/link", { chave, link }),
  digitar: (chave, o) => digitarReal(chave, o),
  tabelasNovo: (cpf) => chamar(`/tabelas-novo/${cpf}`),
  llm: () => chamar("/llm"),
  baixa: (chave, obs) => chamar("/financeiro/baixa", { chave, obs }),
  gestao: () => chamar("/gestao"),
  origemReversao: (cpf, contrato) => chamar(`/reversao/${cpf}?contrato=${encodeURIComponent(contrato)}`),
  dados: (cpf) => chamar(`/ficha/${cpf}/dados`),
  responder: responderReal,
  anexar: async (cpf, tipo, arquivos) => chamar(`/ficha/${cpf}/documentos`, { tipo, arquivos: await Promise.all(arquivos.map(paraBase64)) }),
};

export const apiMesa = MODO_REAL ? real : exemplo;
/** Arquivo do documento (abre numa aba nova; o motor registra quem abriu). No modo exemplo não há arquivo. */
export const urlDocumentoMesa = (cpf: string, id: number) => (MODO_REAL ? `/api/portal/mesa/ficha/${cpf}/documentos/${id}` : "");

/** Sala de vídeo do atendimento (16/12): Google Meet da conta paga do time, que grava na nuvem.
 *  meet.google.com/new cria a reunião na conta logada no navegador de quem atende; nenhum dado do cliente vai na URL. */
export function salaVideo() {
  return "https://meet.google.com/new";
}
