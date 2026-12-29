/** Os 8 status que o parceiro vê (especificação fase 1, 09/12). Ordem da esteira. */
export type StatusPedido =
  | "AGUARDANDO_DOCUMENTOS"
  | "RECEBIDO"
  | "EM_VALIDACAO"
  | "PROPOSTA_ENVIADA"
  | "AGUARDANDO_ASSINATURA"
  | "ANUENCIA"
  | "PAGA"
  | "NAO_APROVADO";

export interface Oferta {
  prazo: number;          // meses
  parcela: number;
  valorLiberado: number;
  taxaMensal: number | null; // juros % a.m. da tabela do banco (null quando não há fonte)
  /** Custo efetivo % a.m.: taxa implícita em parcela / valor liberado (inclui IOF e custos). */
  cetMensal?: number | null;
  banco?: string | null;  // banco da melhor oferta do motor neste prazo
  /** POTENCIAL_MOTOR: cliente endividado, valor do potencial do motor; o extrato confirma. */
  previa?: string;
}

export interface Simulacao {
  id: string;
  nome: string;           // primeiro nome devolvido pela consulta
  cpf: string;
  celular: string;
  margemDisponivel: number;
  ofertas: Oferta[];
  semOferta?: boolean;    // o motor não tem empréstimo novo para este cliente hoje
  /** O que o motor já sabe do cliente (INSS/cadastro). Só vem o que existir. */
  cadastro?: { nome?: string; nascimento?: string; cep?: string; endereco?: string; numero?: string;
    complemento?: string; bairro?: string; cidade?: string; uf?: string };
  /** Como o benefício é pago no INSS. */
  recebimento?: { meio?: "CARTAO" | "CONTA" | null; banco?: string | null };
  /** O que o motor concluiu: caminho quando não há empréstimo novo e os benefícios que ele usou. */
  analise?: AnaliseMotor;
  criadaEm: string;
}

export type TipoDocumento = "DOCUMENTO_PESSOAL" | "EXTRATO_INSS";

export interface Documento {
  tipo: TipoDocumento;
  enviado: boolean;
  enviadoEm?: string;
}

export interface EventoPedido {
  status: StatusPedido;
  quando: string;
}

export interface BeneficioMotor {
  chave: string;              // REF | SEC (papel no motor)
  papel?: "REF" | "SEC" | null;
  especie: string;
  nbFinal?: string | null;    // 4 últimos dígitos do NB
  margem: number;
  novo?: Oferta | null;       // empréstimo novo deste benefício
  /** 30/12: aumento do reajuste deste benefício (o mesmo do Gerar pedido do painel) */
  aumento?: { ano?: number | null; valor: number; parcela: number; prazo: number; banco?: string | null; tabela?: string | null; recebeEm?: string | null } | null;
}

/** Aumento por benefício; sem a lista por benefício, o aumento único da análise vale para o primeiro. */
export function aumentosDe(a?: AnaliseMotor | null): { chave: string; especie: string; nbFinal?: string | null; aumento: NonNullable<BeneficioMotor["aumento"]> }[] {
  const bens = a?.beneficios ?? [];
  const por = bens.filter((b) => b.aumento && b.aumento.valor > 0).map((b) => ({ chave: b.chave, especie: b.especie, nbFinal: b.nbFinal, aumento: b.aumento! }));
  if (por.length) return por;
  const mc = a?.margemComplementar;
  return mc && mc.valor > 0 ? [{ chave: bens[0]?.chave ?? "REF", especie: bens[0]?.especie ?? "", nbFinal: bens[0]?.nbFinal, aumento: mc }] : [];
}

/** Uma linha do pedido: novo num benefício ou portabilidade de contratos de um benefício. */
export interface OpcaoPorta { banco: string; tabela?: string | null; novoPrazo?: number | null; troco: number; taxa?: number | null; doMotor: boolean }

export interface LinhaSelecionada {
  tipo: "NOVO" | "PORTABILIDADE" | "AUMENTO";
  beneficio: string;
  prazo?: number;
  valor?: number;
  contratos?: string[];
  /** 29/12: só o time (Mesa) — tabela do banco escolhida para o novo; motivo obrigatório quando libera menos que a do motor */
  tabela?: { config_id?: number; banco: string; tabela?: string | null; prazo?: number; motivo?: string };
}

export interface AnaliseMotor {
  caminho: "OFERTA_NOVO" | "PORTABILIDADE" | "EXTRATO" | "SEM_OPCAO";
  cenario?: string | null;
  perfil?: string | null;
  trocoPortabilidade?: number | null;
  bancoPortabilidade?: string | null;
  beneficios: BeneficioMotor[];
  /** Margem total do cliente (soma dos benefícios). */
  margem?: number | null;
  motivo?: string | null;
  /** Novo pelo potencial do motor (endividado). */
  novo?: Oferta | null;
  portabilidade?: {
    banco?: string | null; troco: number; saldo: number;
    contratos: { id: string; beneficio?: string | null; bancoAtual?: string | number | null; parcelaAtual?: number | null; parcelasPagas: number; parcelasEmAberto: number;
      saldo: number; troco: number; novoPrazo?: number | null; valorCredito: number;
      /** 30/12: tabela do motor e, só para o time, os bancos que o motor ranqueou para este contrato (uma tabela por banco) */
      tabela?: string | null; opcoes?: OpcaoPorta[] }[];
  } | null;
  refin?: { banco?: string | null; reducaoParcela?: number | null } | null;
  margemComplementar?: { ano?: number | null; valor: number; parcela: number; prazo: number; banco?: string | null } | null;
  precisaExtrato?: boolean;
}

export interface Pedido {
  protocolo: string;
  /** EMPRESTIMO (novo, com valor) ou ANALISE (portabilidade/refin pelo extrato; valor = troco estimado). */
  tipo?: "EMPRESTIMO" | "ANALISE" | "AUMENTO";
  /** Pedido com várias linhas (novo por benefício e portabilidade por contrato). */
  linhas?: { tipo: "NOVO" | "PORTABILIDADE" | "AUMENTO"; beneficio: string; especie: string; nbFinal?: string | null;
    valor?: number; parcela?: number; prazo?: number; banco?: string | null; troco?: number; contratos?: unknown[] }[] | null;
  cliente: { nome: string; cpf: string; celular: string };
  oferta: Oferta;
  status: StatusPedido;
  motivo?: string;        // quando Não aprovado
  agente: string;
  documentos: Documento[];
  eventos: EventoPedido[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface DadosCliente {
  nome: string;
  nascimento: string;
  email?: string;
  cep: string;
  endereco: string;
  numero: string;
  complemento?: string;
  // para a digitação (modelo da LP)
  sexo?: string;
  estadoCivil?: string;
  nomeMae?: string;
  nomePai?: string;
  /** "não consta no documento" no lugar do nome do pai */
  paiNaoConsta?: boolean;
  naturalidadeCidade?: string;
  naturalidadeUf?: string;
  rg?: string;
  orgaoEmissor?: string;
  ufRg?: string;
  dataExpedicao?: string;
}

export interface DadosBancarios {
  recebimento: "CONTA" | "CARTAO" | ""; // CONTA: crédito vai na conta do benefício (validada pelo extrato)
  banco: string;
  agencia: string;
  conta: string;
  tipoConta: "CORRENTE" | "POUPANCA";
  contaDoCliente: boolean;
}

export interface Usuario {
  nome: string;
  email: string;
  papel: "GESTOR" | "AGENTE" | "ADMIN";
  organizacao: string;
  /** usuário do time (Mesa), mesmo quando vinculado à venda própria */
  equipe?: boolean;
}

export interface Painel {
  mes: { pedidos: number; emAndamento: number; pagos: number; valorPago: number };
  pendencias: Pedido[];
  ultimos: Pedido[];
}

export interface Organizacao {
  id: number;
  nome: string;
  cnpj: string;
  ativa: boolean;
  agentes: { id: number; nome: string; email: string; papel: "GESTOR" | "AGENTE"; ativo: boolean }[];
}

/** Documentos enviados pelo portal (mesmo caminho do painel: Worker, cofre e OCR do motor). */
export type GrupoDocumento = "EXTRATO" | "HOLERITE" | "RG" | "CNH" | "CIN" | "CARTAO_BENEFICIO";
export type EstadoDocumento = "LENDO" | "LIDO" | "RECEBIDO" | "RECUSADO";
export interface SituacaoDocumento { estado: EstadoDocumento; mensagem: string | null; enviadoEm: string;
  /** Forma de recebimento e conta lidas neste extrato (a única fonte aceita). */
  conta?: { meio: "CONTA" | "CARTAO"; banco?: string | null; agencia?: string | null; conta?: string | null } }
export interface CadastroMotor {
  nome?: string | null;
  nascimento?: string | null;
  recebeCartao?: boolean;
  contaBeneficio?: { banco: string; agencia: string; conta: string } | null;
  bloqueioAssinatura?: string | null;
  /** cadastro-dados do motor (OCR dos documentos + cadastro): o que já temos e o que falta para a digitação */
  jaTemos?: Partial<Record<"sexo" | "estadoCivil" | "nomeMae" | "nomePai" | "naturalidadeCidade" | "naturalidadeUf" | "rg" | "orgaoEmissor" | "ufRg" | "dataExpedicao", string>>;
  faltando?: string[];
}
/** Oferta refeita pelo motor com o extrato (a simulação é só a prévia). */
export interface ConfirmacaoOferta {
  estado: "SEM_EXTRATO" | "PROCESSANDO" | "CONFIRMADA" | "CONFERENCIA" | "SEM_EMPRESTIMO_NOVO";
  mensagem?: string;
  oferta?: Oferta;
  margemExtrato?: number | null;
  margemPrevia?: number | null;
  /** Sem empréstimo novo, mas o motor vê portabilidade pelo extrato. */
  portabilidade?: boolean;
}
export interface StatusDocumentos {
  docs: Partial<Record<GrupoDocumento, SituacaoDocumento>>;
  cadastro: CadastroMotor;
  confirmacao?: ConfirmacaoOferta;
  /** Extrato mais recente de cada benefício, pelo final do NB lido no extrato. */
  extratosPorNb?: Record<string, SituacaoDocumento>;
}
/** Onde o documento entra: na simulação (pedido em montagem) ou num pedido já emitido. */
export type AlvoDocumento = { simulacaoId: string } | { protocolo: string };
