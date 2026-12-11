/**
 * Camada de dados do portal. Hoje responde com dados de exemplo (mock.ts).
 * Na integração, cada função passa a chamar a rota equivalente do motor
 * (/api/portal/..., ver tabela "Rotas do motor" na especificação), com cookie
 * de sessão HttpOnly. As telas não mudam: só este arquivo.
 */
import { ofertasPara, organizacoesExemplo, pedidosExemplo, usuarioExemplo } from "./mock";
import type { DadosBancarios, DadosCliente, Painel, Pedido, Simulacao, TipoDocumento } from "./tipos";
import { EM_ANDAMENTO, PEDE_ACAO } from "./status";
import { soDigitos } from "./formato";

const espera = (ms = 450) => new Promise((r) => setTimeout(r, ms));

export const api = {
  /** POST /api/portal/auth/login */
  async entrar(email: string, senha: string) {
    await espera();
    if (!email || senha.length < 6) throw new Error("E-mail ou senha inválidos.");
    return usuarioExemplo;
  },

  /** GET /api/portal/me */
  async eu() {
    return usuarioExemplo;
  },

  /** POST /api/portal/simulacoes  (consulta da margem + ofertas-novo no motor) */
  async simular(cpf: string, celular: string): Promise<Simulacao> {
    await espera(900);
    const d = soDigitos(cpf);
    const margem = 180 + (Number(d.slice(-3)) % 340); // varia por CPF, só para o exemplo
    return {
      id: `SIM-${d.slice(-4)}`,
      nome: "Cliente",
      cpf: d,
      celular: soDigitos(celular),
      margemDisponivel: margem,
      ofertas: ofertasPara(margem),
      criadaEm: new Date().toISOString(),
    };
  },

  /** POST /api/portal/pedidos */
  async emitirPedido(_: {
    simulacaoId: string;
    prazo: number;
    cliente: DadosCliente;
    banco: DadosBancarios;
    documentos: TipoDocumento[];
    observacao?: string;
  }) {
    await espera(1000);
    const faltam = (["DOCUMENTO_PESSOAL", "EXTRATO_INSS"] as TipoDocumento[]).filter((t) => !_.documentos.includes(t));
    return { protocolo: `CC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`, faltamDocumentos: faltam };
  },

  /** GET /api/portal/pedidos */
  async pedidos(): Promise<Pedido[]> {
    await espera(300);
    return [...pedidosExemplo].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  },

  /** GET /api/portal/pedidos/{protocolo} */
  async pedido(protocolo: string): Promise<Pedido | undefined> {
    await espera(300);
    return pedidosExemplo.find((p) => p.protocolo === protocolo);
  },

  /** GET /api/portal/painel */
  async painel(): Promise<Painel> {
    await espera(300);
    const lista = await api.pedidos();
    const pagos = lista.filter((p) => p.status === "PAGA");
    return {
      mes: {
        pedidos: lista.length,
        emAndamento: lista.filter((p) => EM_ANDAMENTO.includes(p.status)).length,
        pagos: pagos.length,
        valorPago: pagos.reduce((s, p) => s + p.oferta.valorLiberado, 0),
      },
      pendencias: lista.filter((p) => PEDE_ACAO.includes(p.status)),
      ultimos: lista.slice(0, 4),
    };
  },

  /** GET /api/portal/admin/organizacoes */
  async organizacoes() {
    await espera(300);
    return organizacoesExemplo;
  },
};
