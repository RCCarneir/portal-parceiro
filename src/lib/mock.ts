/**
 * Dados de EXEMPLO. Nomes e CPFs inventados; nenhum dado real de cliente.
 * Tudo aqui é substituído pelas rotas /api/portal do motor na integração.
 */
import type { Oferta, Organizacao, Pedido, StatusPedido, Usuario } from "./tipos";

export const usuarioExemplo: Usuario = {
  nome: "Juliana Scopel",
  email: "juliana@scopelodonto.com.br",
  papel: "GESTOR",
  organizacao: "Scopel Odonto",
};

// Coeficientes ilustrativos por prazo (não são tabela de banco).
const COEF: [number, number, number][] = [
  [84, 0.02243, 1.66],
  [72, 0.02421, 1.68],
  [60, 0.02705, 1.7],
  [48, 0.03125, 1.72],
  [36, 0.03824, 1.74],
  [24, 0.05245, 1.76],
];

export function ofertasPara(margem: number): Oferta[] {
  return COEF.map(([prazo, coef, taxa]) => ({
    prazo,
    parcela: margem,
    valorLiberado: Math.floor(margem / coef / 10) * 10,
    taxaMensal: taxa,
    cetMensal: Math.round(taxa * 1.07 * 100) / 100,
    banco: ["BANRISUL", "C6", "PAN"][prazo % 3],
  }));
}

const agora = Date.now();
const dias = (n: number) => new Date(agora - n * 86_400_000).toISOString();

function eventosAte(status: StatusPedido, inicio: number): Pedido["eventos"] {
  const ordem: StatusPedido[] = ["RECEBIDO", "EM_VALIDACAO", "PROPOSTA_ENVIADA", "AGUARDANDO_ASSINATURA", "ANUENCIA", "PAGA"];
  if (status === "AGUARDANDO_DOCUMENTOS") return [{ status, quando: dias(inicio) }];
  if (status === "NAO_APROVADO")
    return [
      { status: "RECEBIDO", quando: dias(inicio) },
      { status: "EM_VALIDACAO", quando: dias(inicio - 0.5) },
      { status: "NAO_APROVADO", quando: dias(inicio - 1) },
    ];
  const ate = ordem.indexOf(status);
  return ordem.slice(0, ate + 1).map((s, i) => ({ status: s, quando: dias(Math.max(inicio - i * 1.2, 0)) }));
}

type Linha = [string, string, string, number, number, StatusPedido, number, string?];
const linhas: Linha[] = [
  ["CC-24A7K", "Maria Aparecida Souza", "52998224725", 84, 412, "AGUARDANDO_ASSINATURA", 3],
  ["CC-24A3P", "José Carlos Pereira", "11144477735", 72, 298, "AGUARDANDO_DOCUMENTOS", 1],
  ["CC-249ZT", "Antônia Ferreira Lima", "39053344705", 84, 520, "PAGA", 9],
  ["CC-249XB", "Sebastião Rodrigues", "71460238008", 60, 187, "EM_VALIDACAO", 1],
  ["CC-249RM", "Francisca das Chagas", "86288366757", 84, 365, "ANUENCIA", 6],
  ["CC-249KD", "Raimundo Nonato Alves", "15350946056", 48, 240, "NAO_APROVADO", 5, "Margem consignável comprometida após a validação do benefício."],
  ["CC-248QW", "Luzia Martins", "29537914880", 84, 455, "PROPOSTA_ENVIADA", 2],
  ["CC-248PA", "Geraldo Batista", "06432981055", 72, 310, "PAGA", 14],
  ["CC-248LC", "Terezinha Gomes", "87748248800", 84, 198, "RECEBIDO", 0.2],
];

export const pedidosExemplo: Pedido[] = linhas.map(([protocolo, nome, cpf, prazo, parcela, status, idade, motivo]) => {
  const oferta = ofertasPara(parcela).find((o) => o.prazo === prazo)!;
  const eventos = eventosAte(status, idade);
  const docsOk = status !== "AGUARDANDO_DOCUMENTOS";
  return {
    protocolo,
    cliente: { nome, cpf, celular: "27999990000" },
    oferta,
    status,
    motivo,
    agente: idade > 5 ? "Juliana Scopel" : "Rafael (recepção)",
    documentos: [
      { tipo: "DOCUMENTO_PESSOAL", enviado: docsOk, enviadoEm: docsOk ? dias(idade) : undefined },
      { tipo: "EXTRATO_INSS", enviado: docsOk, enviadoEm: docsOk ? dias(idade) : undefined },
    ],
    eventos,
    criadoEm: dias(idade),
    atualizadoEm: eventos[eventos.length - 1].quando,
  };
});

export const organizacoesExemplo: Organizacao[] = [
  {
    id: 1,
    nome: "Scopel Odonto",
    cnpj: "12.345.678/0001-90",
    ativa: true,
    agentes: [
      { id: 1, nome: "Juliana Scopel", email: "juliana@scopelodonto.com.br", papel: "GESTOR", ativo: true },
      { id: 2, nome: "Rafael (recepção)", email: "recepcao@scopelodonto.com.br", papel: "AGENTE", ativo: true },
    ],
  },
];
