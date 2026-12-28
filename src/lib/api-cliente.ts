/**
 * Dados da área do cliente final (/cliente). Mesma chave do portal:
 * NEXT_PUBLIC_PORTAL_API=real chama /api/cliente/*; senão, dados de exemplo.
 */
import type { StatusPedido } from "./tipos";
import { MODO_REAL } from "./api";

export interface Contrato {
  id: string;
  status: StatusPedido;
  produto: string;
  valor: number | null;
  parcela: number | null;
  prazo: number | null;
  linkAssinatura: string | null;
  detalhe?: string | null;   // 28/12: o que está acontecendo, pela etapa da Mesa
  rotulo?: string;           // nome do passo quando a Mesa sabe mais que o status (ex.: Contrato assinado)
  passo?: number;            // posição na barra quando difere do status
  parceiro: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

const MENSAGENS: Record<string, string> = {
  link_invalido: "Este link não vale mais. Peça um novo a quem te atendeu.",
  data_nao_confere: "A data não confere. Confira e tente de novo.",
  muitas_tentativas: "Muitas tentativas. Espere 30 minutos e tente de novo.",
  sem_data_cadastrada: "Não conseguimos confirmar seus dados por aqui. Fale com a gente.",
};

export class ErroCliente extends Error {
  constructor(public status: number, public codigo: string) {
    super(MENSAGENS[codigo] ?? "Não foi possível abrir agora. Tente de novo em instantes.");
  }
}

async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/cliente${caminho}`, {
      method: corpo !== undefined ? "POST" : "GET",
      credentials: "same-origin",
      headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ErroCliente(0, "sem_conexao");
  }
  if (r.ok) return (await r.json()) as T;
  let codigo = "";
  try {
    const d = (await r.json())?.detail;
    codigo = typeof d === "string" ? d : "";
  } catch {}
  throw new ErroCliente(r.status, codigo);
}

const espera = (ms = 400) => new Promise((r) => setTimeout(r, ms));
let exemploEntrou = false;

const exemplo = {
  async eu(_t: string) {
    await espera();
    if (!exemploEntrou) throw new ErroCliente(401, "sessao_ausente");
    return { nome: "José" };
  },
  async entrar(_t: string, nascimento: string) {
    await espera();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) throw new ErroCliente(401, "data_nao_confere");
    exemploEntrou = true;
    return { nome: "José" };
  },
  async contratos(): Promise<Contrato[]> {
    await espera();
    const agora = new Date().toISOString();
    return [
      { id: "OP-1", status: "AGUARDANDO_ASSINATURA", produto: "INSS", valor: 8000, parcela: 190, prazo: 84,
        linkAssinatura: "#", parceiro: "Scopel Odonto", criadoEm: agora, atualizadoEm: agora },
      { id: "C-77", status: "PROPOSTA_ENVIADA", produto: "INSS", valor: 6200, parcela: null, prazo: null, linkAssinatura: null, parceiro: null,
        rotulo: "Contrato assinado", passo: 4, detalhe: "Contrato assinado. Aguardando a data de liberação do INSS. Previsão: 20/01/2027.",
        criadoEm: "2026-12-10T10:00:00", atualizadoEm: "2026-12-20T10:00:00" },
      { id: "OP-0", status: "PAGA", produto: "INSS", valor: 5200, parcela: 132.4, prazo: 96,
        linkAssinatura: null, parceiro: null, criadoEm: "2026-03-10T10:00:00", atualizadoEm: "2026-03-28T15:20:00" },
    ];
  },
  async autoatendimento() {
    await espera();
    return { disponivel: true, atendidoPor: "Scopel Odonto" };
  },
  async sair() {
    exemploEntrou = false;
    return { ok: true };
  },
};

const real: typeof exemplo = {
  eu: (t) => chamar(`/me${t ? `?t=${encodeURIComponent(t)}` : ""}`),
  entrar: (t, nascimento) => chamar("/entrar", { t, nascimento }),
  contratos: () => chamar("/contratos"),
  sair: () => chamar("/sair", {}),
  autoatendimento: () => chamar("/autoatendimento"),
};

export const apiCliente = MODO_REAL ? real : exemplo;
