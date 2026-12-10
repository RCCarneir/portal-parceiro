import type { StatusPedido } from "./tipos";

interface InfoStatus {
  rotulo: string;
  /** O que falta, em linguagem simples, mostrado ao parceiro. */
  falta?: string;
  /** Classes do selo: fundo claro com texto escuro, para passar no contraste. */
  selo: string;
}

export const STATUS: Record<StatusPedido, InfoStatus> = {
  AGUARDANDO_DOCUMENTOS: {
    rotulo: "Aguardando documentos",
    falta: "Enviar o documento pessoal e/ou o extrato do INSS",
    selo: "bg-destaque-suave text-alerta-texto",
  },
  RECEBIDO: { rotulo: "Recebido", selo: "bg-gelo text-marca" },
  EM_VALIDACAO: {
    rotulo: "Em validação",
    falta: "Nossa equipe está conferindo os dados. Se faltar algo, avisamos aqui.",
    selo: "bg-gelo text-marca",
  },
  PROPOSTA_ENVIADA: { rotulo: "Proposta enviada", selo: "bg-gelo text-marca" },
  AGUARDANDO_ASSINATURA: {
    rotulo: "Aguardando assinatura",
    falta: "O cliente precisa assinar o contrato pelo link que recebeu",
    selo: "bg-destaque-suave text-alerta-texto",
  },
  ANUENCIA: {
    rotulo: "Anuência",
    falta: "Contrato em averbação. Depois, o cliente dá o aceite no INSS (Meu INSS)",
    selo: "bg-destaque-suave text-alerta-texto",
  },
  PAGA: { rotulo: "Paga", selo: "bg-sucesso-suave text-sucesso-texto" },
  NAO_APROVADO: { rotulo: "Não aprovado", selo: "bg-erro-suave text-erro" },
};

/** Ordem da esteira para a linha do tempo (Não aprovado fica fora: é um desvio). */
export const ESTEIRA: StatusPedido[] = [
  "RECEBIDO",
  "EM_VALIDACAO",
  "PROPOSTA_ENVIADA",
  "AGUARDANDO_ASSINATURA",
  "ANUENCIA",
  "PAGA",
];

export const EM_ANDAMENTO: StatusPedido[] = [
  "AGUARDANDO_DOCUMENTOS",
  "RECEBIDO",
  "EM_VALIDACAO",
  "PROPOSTA_ENVIADA",
  "AGUARDANDO_ASSINATURA",
  "ANUENCIA",
];

/** Status em que a ação é do parceiro ou do cliente (aparecem em "Pendências"). */
export const PEDE_ACAO: StatusPedido[] = ["AGUARDANDO_DOCUMENTOS", "AGUARDANDO_ASSINATURA", "ANUENCIA"];
