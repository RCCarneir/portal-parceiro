/**
 * Página do Funil (17/12) — só gestão, só leitura. Acompanha o robô (aquecimento) e a operação com o que o motor
 * já grava: os mesmos cards do quadro de Vendas, os eventos da régua e a esteira da Mesa. Sem custo de mídia.
 */
import { MODO_REAL } from "./api";

export type Periodo = 1 | 7 | 30;
export interface EtapaResumo { id: string; nome: string; total: number; pctAnterior: number | null }
export interface ColunaAgora { id: string; nome: string; total: number; robo: number; time: number; ate24: number; d1a2: number; d3a7: number; mais7: number }
export interface Parado {
  chave: string; nome: string; telefone: string; cpf: string; canal: string; paradoH: number; toques: number;
  ultimoToque: string | null; ultimoToqueEm: string | null; desdeEtapa: string | null; responsavel: string; posseTipo: string; campanha: boolean;
}
export interface EtapaPendente { pendentes: number; toques: Record<"0" | "1" | "2" | "3+", number>; parados: Parado[] }
export interface Regua {
  nome: string; disparos: number; hoje: number; responderam24h: number; aguardando: number; pct: number | null;
  /** "rotina": toques da rotina diária (zap_envios_log), com resultado e valor em jogo quando der para medir */
  fonte?: "rotina"; resultadoNome?: string | null; resultado?: number | null; valor?: number | null;
}
export interface Origem { canal: string; tipo: string; movimento: number; novos: number; responderam: number; extrato: number; pedido: number }
export interface Funil {
  periodo: { dias: Periodo; inicio: string; agora: string; calculadoEm?: string };
  /** true: a conta nova ainda está rodando no servidor e estes números são da última conta pronta. */
  atualizando?: boolean;
  novos: number;
  resumo: EtapaResumo[];
  aparte?: { id: string; nome: string; total: number; pct: number | null }[];
  pagos: { qtd: number; valor: number; itens: { nome: string; cpf: string; banco: string; tabela: string; valor: number; em: string | null; responsavel: string }[] };
  pedidos: { qtd: number; valor: number; porStatus: { status: string; qtd: number; valor: number }[] };
  perfilOrigem: { perfil: string; origem: string; qtd: number; oferta: number; pedidos: number }[];
  agora: { colunas: ColunaAgora[]; faixas: { id: "ate24" | "d1a2" | "d3a7" | "mais7"; nome: string }[]; campanha: number };
  extrato: EtapaPendente;
  documentos: EtapaPendente;
  tempoAteMandar: { pedidosNoPeriodo: number; mandaram: number; pct: number | null; mediaH: number | null; medianaH: number | null; amostra: number };
  roboTime: { pedidos: number; pedidosRobo: number; pedidosTime: number; comTimePorEtapa: { id: string; nome: string; total: number }[];
    esperandoTime: { motivo: string; total: number }[] };
  origem: Origem[];
  /** motor v42: cada cliente uma vez, Google primeiro (gclid, gbraid, wbraid, utm), depois o canal do WhatsApp */
  midia?: Midia[];
  reguas: Regua[];
}

export type Midia = { midia: string; movimento: number; novos: number; responderam: number; extrato: number; pedido: number; detalhe: { regra: string; total: number }[] };

const ha = (h: number) => new Date(Date.now() - h * 3600e3).toISOString().slice(0, 19);
const fator = (d: Periodo) => (d === 1 ? 0.15 : d === 7 ? 1 : 3.6);
function exemploDe(dias: Periodo): Funil {
  const f = fator(dias), n = (v: number) => Math.max(0, Math.round(v * f));
  const tot = [n(412), n(268), n(78), n(51), n(12)];
  const nomes = ["Com movimento", "Responderam no período", "Receberam pedido de extrato", "Mandaram depois do pedido", "Viraram pedido"];
  const ids = ["MOVIMENTO", "RESPONDEU", "EXTRATO", "DOCUMENTOS", "PEDIDO"];
  const parados = (base: number): Parado[] => [
    { chave: "2799990004", nome: "Luiz Fernando", telefone: "2799990004", cpf: "", canal: "LP_6805", paradoH: base + 52, toques: 3, ultimoToque: "Follow 48h", ultimoToqueEm: ha(6), desdeEtapa: ha(base + 70), responsavel: "LLM", posseTipo: "LLM", campanha: false },
    { chave: "2799990003", nome: "Ana Paula Rocha", telefone: "2799990003", cpf: "52998224725", canal: "RECEPTIVO_6597", paradoH: base + 26, toques: 2, ultimoToque: "Follow 24h", ultimoToqueEm: ha(10), desdeEtapa: ha(base + 30), responsavel: "", posseTipo: "SEM", campanha: false },
    { chave: "2799990012", nome: "Rute", telefone: "2799990012", cpf: "", canal: "CAMP_6500", paradoH: base + 4, toques: 1, ultimoToque: "Pedimos extrato", ultimoToqueEm: ha(base + 4), desdeEtapa: ha(base + 4), responsavel: "Milene", posseTipo: "TIME", campanha: false },
  ];
  const col = (id: string, nome: string, t: number, time: number): ColunaAgora => ({ id, nome, total: t, robo: t - time, time,
    ate24: Math.round(t * 0.4), d1a2: Math.round(t * 0.3), d3a7: Math.round(t * 0.2), mais7: t - Math.round(t * 0.4) - Math.round(t * 0.3) - Math.round(t * 0.2) });
  return {
    periodo: { dias, inicio: ha(dias * 24), agora: ha(0), calculadoEm: ha(dias === 1 ? 0 : 9) }, novos: n(180),
    aparte: [{ id: "ENVIOU", nome: "Mandaram extrato ou documento (com ou sem pedido)", total: n(94), pct: 22.8 },
      { id: "PEDIDO_TOTAL", nome: "Viraram pedido (todos)", total: n(31), pct: 7.5 },
      { id: "OFERTA", nome: "Com oferta", total: n(41), pct: 10 }],
    resumo: tot.map((t, i) => ({ id: ids[i], nome: nomes[i], total: t, pctAnterior: i ? Math.round((1000 * t) / Math.max(1, tot[i - 1])) / 10 : null })),
    pagos: { qtd: n(3), valor: n(3) * 7350, itens: [
      { nome: "Raquel Souza Lima", cpf: "11144477735", banco: "BRB", tabela: "INCONTA > REFIN DA PORTABILIDADE", valor: 12377.02, em: ha(5), responsavel: "Milene" },
      { nome: "Sebastião Moreira", cpf: "52998224725", banco: "FACTA", tabela: "NOVO 84", valor: 5400, em: ha(30), responsavel: "Maiara" }] },
    pedidos: { qtd: n(15), valor: n(15) * 2634.36, porStatus: [{ status: "PEDIDO_RECEBIDO", qtd: n(9), valor: n(9) * 2500 },
      { status: "EM_FORMALIZACAO", qtd: n(4), valor: n(4) * 3100 }, { status: "REPROVADO", qtd: n(2), valor: n(2) * 2200 }] },
    perfilOrigem: [{ perfil: "inss", origem: "SITE", qtd: n(18), oferta: n(1), pedidos: n(4) }, { perfil: "clt", origem: "SITE", qtd: n(11), oferta: 0, pedidos: n(2) },
      { perfil: "inss", origem: "WHATSAPP", qtd: n(8), oferta: n(1), pedidos: n(3) }, { perfil: "veiculo", origem: "SITE", qtd: n(2), oferta: 0, pedidos: 0 }],
    agora: { colunas: [col("ENTROU", "Entrou", n(120), 0), col("QUALIFICANDO", "Qualificando", n(84), 0), col("NEGOCIACAO", "Negociação", n(12), n(12)),
      col("EXTRATO", "Extrato solicitado", n(38), n(4)), col("DOCUMENTOS", "Documentos", n(27), n(6)), col("PEDIDO", "Pedido", n(9), n(5)),
      col("ANDAMENTO", "Contrato em andamento", n(22), n(8))],
      faixas: [{ id: "ate24", nome: "Até 24 h" }, { id: "d1a2", nome: "1 a 2 dias" }, { id: "d3a7", nome: "3 a 7 dias" }, { id: "mais7", nome: "Mais de 7 dias" }], campanha: n(64) },
    extrato: { pendentes: n(38), toques: { "0": n(6), "1": n(14), "2": n(10), "3+": n(8) }, parados: parados(20) },
    documentos: { pendentes: n(27), toques: { "0": n(9), "1": n(8), "2": n(6), "3+": n(4) }, parados: parados(8) },
    tempoAteMandar: { pedidosNoPeriodo: n(96), mandaram: n(58), pct: 60.4, mediaH: 19.5, medianaH: 11, amostra: n(58) },
    roboTime: { pedidos: n(31), pedidosRobo: n(19), pedidosTime: n(12),
      comTimePorEtapa: [{ id: "NEGOCIACAO", nome: "Negociação", total: n(12) }, { id: "EXTRATO", nome: "Extrato solicitado", total: n(4) }, { id: "DOCUMENTOS", nome: "Documentos", total: n(6) }, { id: "PEDIDO", nome: "Pedido", total: n(5) }],
      esperandoTime: [{ motivo: "Quente e parado", total: n(9) }, { motivo: "Pediu humano", total: n(5) }, { motivo: "Objeção", total: n(3) }] },
    origem: [
      { canal: "LP_6805", tipo: "LP", movimento: n(190), novos: n(90), responderam: n(120), extrato: n(50), pedido: n(17) },
      { canal: "CAMP_6500", tipo: "Campanha", movimento: n(130), novos: n(60), responderam: n(80), extrato: n(28), pedido: n(9) },
      { canal: "CAMP_6622", tipo: "Campanha", movimento: n(62), novos: n(25), responderam: n(45), extrato: n(12), pedido: n(3) },
      { canal: "RECEPTIVO_6597", tipo: "WhatsApp", movimento: n(30), novos: n(5), responderam: n(23), extrato: n(6), pedido: n(2) },
    ],
    midia: [
      { midia: "Google", movimento: n(70), novos: n(48), responderam: n(41), extrato: n(19), pedido: n(7), detalhe: [{ regra: "gclid", total: n(52) }, { regra: "gbraid", total: n(11) }, { regra: "utm paga", total: n(7) }] },
      { midia: "WhatsApp 6805", movimento: n(150), novos: n(52), responderam: n(95), extrato: n(36), pedido: n(12), detalhe: [] },
      { midia: "WhatsApp 6622", movimento: n(55), novos: n(20), responderam: n(40), extrato: n(10), pedido: n(3), detalhe: [] },
      { midia: "Campanha", movimento: n(120), novos: n(55), responderam: n(70), extrato: n(25), pedido: n(8), detalhe: [] },
      { midia: "Outros canais", movimento: n(27), novos: n(5), responderam: n(20), extrato: n(6), pedido: n(1), detalhe: [] },
    ],
    reguas: [
      { nome: "Follow D0", disparos: n(160), hoje: n(25), responderam24h: n(52), aguardando: n(20), pct: 37.1 },
      { nome: "Follow 24h", disparos: n(110), hoje: n(16), responderam24h: n(22), aguardando: n(12), pct: 22.4 },
      { nome: "Follow 48h", disparos: n(80), hoje: n(11), responderam24h: n(9), aguardando: n(8), pct: 12.5 },
      { nome: "Follow pedido", disparos: n(25), hoje: n(4), responderam24h: n(8), aguardando: n(3), pct: 36.4 },
      { nome: "Pedimos extrato", disparos: n(96), hoje: n(14), responderam24h: n(40), aguardando: n(10), pct: 46.5 },
      { nome: "IN100 · véspera (89 dias)", disparos: n(8), hoje: n(1), responderam24h: n(3), aguardando: n(1), pct: 42.9, fonte: "rotina", resultadoNome: "viraram pedido", resultado: n(1), valor: 25000 * f },
      { nome: "Mesa · liberação", disparos: n(11), hoje: n(2), responderam24h: n(5), aguardando: n(2), pct: 55.6, fonte: "rotina", resultadoNome: "viraram pago", resultado: n(3), valor: 289000 * f },
      { nome: "Segundo toque do extrato", disparos: 0, hoje: 0, responderam24h: 0, aguardando: 0, pct: null, fonte: "rotina", resultadoNome: null, resultado: null, valor: null },
    ],
  };
}

const exemplo = {
  async funil(dias: Periodo): Promise<Funil> { await new Promise((r) => setTimeout(r, 300)); return exemploDe(dias); },
};

const real: typeof exemplo = {
  async funil(dias) {
    const r = await fetch(`/api/portal/mesa/funil?dias=${dias}`, { credentials: "same-origin", cache: "no-store" });
    if (r.status === 403) throw new Error("Esta página é só para a gestão.");
    if (r.status === 503) {
      const d = (await r.json().catch(() => ({}))) as { detail?: string };
      if (d.detail === "funil_30_madrugada") throw new Error("A conta de 30 dias é feita de madrugada, para não pesar o servidor no horário de trabalho. Ela aparece aqui amanhã cedo.");
      throw new Error("O servidor ainda está calculando estes números. Tente de novo em um minuto.");
    }
    if (!r.ok) throw new Error("Não foi possível carregar agora.");
    return (await r.json()) as Funil;
  },
};

export const apiFunil = MODO_REAL ? real : exemplo;
