/**
 * Camada de dados do portal. As telas só falam com este arquivo.
 *
 * NEXT_PUBLIC_PORTAL_API=real  -> chama o motor em /api/portal/* (mesmo endereço do
 *                                 portal; o Apache do 146 repassa ao motor), com o
 *                                 cookie de sessão HttpOnly.
 * qualquer outro valor          -> dados de exemplo (mock.ts), para ver as telas.
 */
import { ofertasPara, organizacoesExemplo, pedidosExemplo, usuarioExemplo } from "./mock";
import type { LinhaSelecionada, SituacaoDocumento, AlvoDocumento, DadosBancarios, DadosCliente, GrupoDocumento, Organizacao, Painel, Pedido, Simulacao, StatusDocumentos, TipoDocumento, Usuario } from "./tipos";
import { EM_ANDAMENTO, PEDE_ACAO } from "./status";
import { soDigitos } from "./formato";
import { naAreaDoCliente } from "./fluxo";

const espera = (ms = 450) => new Promise((r) => setTimeout(r, ms));

export interface Endereco { cep: string; endereco: string; bairro: string; cidade: string; uf: string }

export const MODO_REAL = process.env.NEXT_PUBLIC_PORTAL_API === "real";

/** Mensagens para os códigos que o motor devolve em "detail". */
const MENSAGENS: Record<string, string> = {
  email_ou_senha_invalidos: "E-mail ou senha inválidos.",
  muitas_tentativas: "Muitas tentativas. Espere 15 minutos e tente de novo.",
  sem_organizacao_ativa: "Seu acesso ainda não foi liberado. Fale com a Carrera Carneiro.",
  acesso_suspenso: "Seu acesso está suspenso. Fale com a Carrera Carneiro.",
  somente_parceiro: "Este usuário não está ligado a uma empresa para simular. Entre com o login de parceiro ou peça à gestão o vínculo com a venda própria.",
  somente_equipe: "Esta área é só do time Carrera Carneiro.",
  cpf_invalido: "Confira o CPF.",
  celular_invalido: "Informe o celular com DDD.",
  autorizacao_do_cliente_obrigatoria: "O cliente precisa autorizar a consulta.",
  limite_diario_de_simulacoes: "Limite de simulações do dia atingido. Fale com a Carrera Carneiro.",
  simulacao_nao_encontrada_ou_vencida: "Esta simulação venceu. Simule de novo.",
  prazo_fora_da_simulacao: "Este prazo não está mais disponível. Simule de novo.",
  conta_precisa_ser_do_cliente: "A conta precisa estar no nome do cliente.",
  dados_bancarios_incompletos: "Preencha banco, agência, conta com dígito e tipo de conta do cliente.",
  reversao_sem_anotacao: "Reversão precisa do motivo e de uma anotação (mínimo 10 letras).",
  reversao_so_equipe: "Só o time pode emitir pedido de reversão.",
  email_obrigatorio: "Informe um e-mail válido do cliente.",
  nome_pai_obrigatorio: "Informe o nome do pai ou marque que não consta no documento.",
  recebimento_invalido: "Informe como o cliente recebe o benefício.",
  valor_acima_do_limite: "Esse valor passa do limite neste prazo. Simule de novo.",
  linha_invalida: "Uma das linhas escolhidas não vale mais. Simule de novo.",
  tabela_nao_vale_mais: "A tabela escolhida não vale mais na análise de hoje. Escolha a tabela de novo.",
  tabela_sem_analise: "Sem análise vigente do motor para escolher tabela. Consulte de novo.",
  motivo_obrigatorio_tabela: "A tabela escolhida libera menos que a do motor: escreva o motivo.",
  valor_fora_da_tabela: "O valor está fora do mínimo ou do máximo da tabela escolhida.",
  tabela_so_equipe: "Só o time escolhe a tabela.",
  contrato_invalido: "Contrato escolhido não pertence a esse benefício. Simule de novo.",
  sem_aumento: "O motor não tem mais o aumento do reajuste para este cliente. Simule de novo.",
  extrato_obrigatorio: "Envie o extrato do INSS antes de pedir a análise.",
  extrato_sem_emprestimo_novo: "Com o extrato, o motor não encontrou empréstimo novo para este cliente. Fale com a mesa.",
  pedido_nao_encontrado: "Pedido não encontrado.",
  autoatendimento_indisponivel: "A simulação por aqui ainda não está liberada para você. Fale com quem te atendeu.",
};

export class ErroPortal extends Error {
  constructor(public status: number, public codigo: string) {
    super(
      MENSAGENS[codigo] ??
        (codigo.startsWith("pedido_ja_existe:")
          ? `Este cliente já tem um pedido em andamento (${codigo.split(":")[1]}).`
          : "Não foi possível concluir agora. Tente de novo em instantes."),
    );
  }
}

async function chamar<T>(caminho: string, init?: { metodo?: string; corpo?: unknown }): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${naAreaDoCliente() ? "/api/cliente" : "/api/portal"}${caminho}`, {
      method: init?.metodo ?? (init?.corpo !== undefined ? "POST" : "GET"),
      credentials: "same-origin",
      headers: init?.corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.corpo !== undefined ? JSON.stringify(init.corpo) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ErroPortal(0, "sem_conexao");
  }
  if (r.ok) return (await r.json()) as T;
  let codigo = "";
  try {
    const d = (await r.json())?.detail;
    codigo = typeof d === "string" ? d : "";
  } catch {}
  const erro = new ErroPortal(r.status, codigo);
  // sessão vencida em qualquer tela: volta para o login (menos no próprio login)
  if (r.status === 401 && caminho !== "/auth/login" && typeof window !== "undefined") {
    window.location.href = naAreaDoCliente() ? "/cliente/" : "/entrar/";
  }
  throw erro;
}

const real = {
  entrar: (email: string, senha: string) => chamar<Usuario>("/auth/login", { corpo: { email, senha } }),
  sair: () => chamar<{ ok: boolean }>("/auth/logout", { metodo: "POST", corpo: {} }),
  eu: () => chamar<Usuario>("/me"),
  simular: (cpf: string) => chamar<Simulacao>("/simulacoes", { corpo: naAreaDoCliente() ? { autorizacao: true } : { cpf: soDigitos(cpf) } }),
  emitirPedido: (p: Parameters<typeof exemplo.emitirPedido>[0]) =>
    chamar<{ protocolo: string; faltamDocumentos: TipoDocumento[] }>("/pedidos", {
      corpo: { simulacaoId: p.simulacaoId, celular: p.celular, prazo: p.prazo, valor: p.valor, cliente: p.cliente, banco: p.banco, observacao: p.observacao,
        linhas: p.linhas ?? [], bancos: p.bancos ?? {}, ...(p.reversao ? { reversao: p.reversao } : {}) },
    }),
  pedirAnalise: (p: Parameters<typeof exemplo.pedirAnalise>[0]) =>
    chamar<{ protocolo: string; status: string }>("/pedidos/analise", { corpo: p }),
  pedidos: () => chamar<Pedido[]>("/pedidos"),
  pedido: (protocolo: string) => chamar<Pedido>(`/pedidos/${encodeURIComponent(protocolo)}`).catch((e) => {
    if (e instanceof ErroPortal && e.status === 404) return undefined;
    throw e;
  }),
  organizacoes: () => chamar<Organizacao[]>("/admin/organizacoes"),
  cep: (cep: string) => chamar<Endereco>(`/cep/${encodeURIComponent(cep)}`),
  linkCliente: (protocolo: string) =>
    chamar<{ url: string }>(`/pedidos/${encodeURIComponent(protocolo)}/link-cliente`, { metodo: "POST", corpo: {} }),
  enviarDocumento: async (alvo: AlvoDocumento, tipo: GrupoDocumento, arquivos: ArquivoEnvio[], extra?: { celular?: string; nome?: string }) =>
    chamar<{ ok: boolean; codigo?: string; mensagem?: string }>("/documentos", {
      corpo: { ...alvo, tipo, arquivos: await Promise.all(arquivos.map(paraBase64)), celular: extra?.celular ?? "", nome: extra?.nome ?? "" },
    }),
  statusDocumentos: (alvo: AlvoDocumento) =>
    chamar<StatusDocumentos>(`/documentos?${new URLSearchParams(alvo as Record<string, string>).toString()}`),
};

export interface ArquivoEnvio { campo: "file_unico" | "file_frente" | "file_verso"; arquivo: File }
export const TAMANHO_MAXIMO = 10 * 1024 * 1024;

export function paraBase64({ campo, arquivo }: ArquivoEnvio) {
  return new Promise<{ campo: string; nome: string; mime: string; base64: string }>((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok({ campo, nome: arquivo.name, mime: arquivo.type || "application/octet-stream", base64: String(r.result) });
    r.onerror = () => falha(new Error("Não foi possível ler o arquivo."));
    r.readAsDataURL(arquivo);
  });
}

// estado dos documentos no modo exemplo (só para ver as telas)
const docsExemplo: Record<string, StatusDocumentos["docs"]> = {};
const extratosExemplo: Record<string, SituacaoDocumento[]> = {};

const exemplo = {
  async enviarDocumento(alvo: AlvoDocumento, tipo: GrupoDocumento, _arquivos: ArquivoEnvio[], _extra?: { celular?: string; nome?: string }) {
    await espera(800);
    const k = JSON.stringify(alvo);
    const d = (docsExemplo[k] ??= {});
    d[tipo] = { estado: tipo === "CARTAO_BENEFICIO" ? "RECEBIDO" : "LENDO", mensagem: null, enviadoEm: new Date().toISOString() };
    if (tipo !== "CARTAO_BENEFICIO") setTimeout(() => {
      d[tipo] = { ...d[tipo]!, estado: "LIDO" };
      if (tipo === "EXTRATO") (extratosExemplo[k] ??= []).push({ ...d[tipo]! });
    }, 2500);
    return { ok: true } as { ok: boolean; codigo?: string; mensagem?: string };
  },
  async statusDocumentos(alvo: AlvoDocumento): Promise<StatusDocumentos> {
    await espera(200);
    const d = docsExemplo[JSON.stringify(alvo)] ?? {};
    const lido = d.EXTRATO?.estado === "LIDO";
    const endividado = "simulacaoId" in alvo && alvo.simulacaoId.endsWith("00");
    const confirmacao: StatusDocumentos["confirmacao"] = !d.EXTRATO ? { estado: "SEM_EXTRATO" } : !lido ? { estado: "PROCESSANDO" }
      : endividado ? { estado: "SEM_EMPRESTIMO_NOVO", portabilidade: true, margemExtrato: 12.4, margemPrevia: 439.75,
          mensagem: "Com o extrato, o motor não vê margem para empréstimo novo. O caminho para este cliente é portabilidade; fale com a mesa." }
      : { estado: "CONFIRMADA", margemExtrato: 240, margemPrevia: 262,
          oferta: { prazo: 96, parcela: 240, valorLiberado: 9870.45, taxaMensal: 1.79, cetMensal: 1.91, banco: "BRB" } };
    // exemplo: o 1º extrato enviado é do benefício final 1200, o 2º do final 2290
    const env = extratosExemplo[JSON.stringify(alvo)] ?? [];
    const extratosPorNb = endividado ? Object.fromEntries(env.map((x, i) => [i === 0 ? "1200" : "2290",
      { ...x, conta: i === 0 ? { meio: "CONTA" as const, banco: "001", agencia: "••63", conta: "••17" } : { meio: "CARTAO" as const, banco: "237" } }])) : undefined;
    return { docs: { ...d }, extratosPorNb, confirmacao, cadastro: lido ? { nome: "MARIA DAS GRACAS SOUZA", nascimento: "1962-03-10", recebeCartao: true, contaBeneficio: { banco: "341", agencia: "••54", conta: "" },
      jaTemos: d.RG?.estado === "LIDO" || d.CNH?.estado === "LIDO" ? { sexo: "F", nomeMae: "Ana Maria de Souza", naturalidadeCidade: "Vitória", naturalidadeUf: "ES",
        rg: "1234567", orgaoEmissor: "SSP", ufRg: "ES", dataExpedicao: "2010-05-02" } : {}, faltando: ["estadoCivil"] } : {} };
  },
  /** GET /api/portal/cep/{cep} (o motor busca; o navegador não sai do domínio) */
  async cep(cep: string): Promise<Endereco> {
    await espera(300);
    return { cep, endereco: "Rua Exemplo", bairro: "Centro", cidade: "Vitória", uf: "ES" };
  },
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
  async simular(cpf: string): Promise<Simulacao> {
    await espera(900);
    const d = soDigitos(naAreaDoCliente() ? "12345678909" : cpf);
    const margem = 180 + (Number(d.slice(-3)) % 340); // varia por CPF, só para o exemplo
    return {
      id: `SIM-${d.slice(-4)}`,
      nome: "Cliente",
      cpf: d,
      celular: "",
      margemDisponivel: margem,
      ofertas: ofertasPara(margem),
      criadaEm: new Date().toISOString(),
      cadastro: { nome: "Maria das Graças Souza", nascimento: "1962-03-10", cep: "29100200", endereco: "Rua das Flores", numero: "45", bairro: "Centro", cidade: "Vila Velha", uf: "ES" },
      recebimento: { meio: "CARTAO", banco: "341" },
      analise: { caminho: "OFERTA_NOVO", beneficios: [{ chave: "REF", papel: "REF", especie: "Aposentadoria por idade", nbFinal: "4410", margem, novo: null }] },
      // CPF terminado em 00: cliente endividado com dois benefícios (para ver a tela sem empréstimo novo)
      ...(d.endsWith("00") ? {
        ofertas: [{ prazo: 96, parcela: 439.75, valorLiberado: 18616.91, taxaMensal: 1.85, cetMensal: 2.0, banco: "FACTA", previa: "POTENCIAL_MOTOR" },
          { prazo: 84, parcela: 439.75, valorLiberado: 17402.1, taxaMensal: 1.85, cetMensal: 2.0, banco: "FACTA", previa: "POTENCIAL_MOTOR" },
          { prazo: 72, parcela: 439.75, valorLiberado: 15930.4, taxaMensal: 1.85, cetMensal: 2.0, banco: "FACTA", previa: "POTENCIAL_MOTOR" }], margemDisponivel: 439.75,
        analise: { caminho: "PORTABILIDADE" as const, cenario: "SOLICITAR_EXTRATO", perfil: "ENDIVIDADO", trocoPortabilidade: 7186.87, bancoPortabilidade: "BRB",
          precisaExtrato: true, refin: null,
          portabilidade: { banco: "BRB", troco: 7186.87, saldo: 9623.21, contratos: [
            { id: "c1", beneficio: "REF", bancoAtual: "Paraná Banco", parcelaAtual: 238, parcelasPagas: 46, parcelasEmAberto: 38, saldo: 5617.27, troco: 4863.16, novoPrazo: 108, valorCredito: 10480.43 },
            { id: "c2", beneficio: "SEC", bancoAtual: "Itaú Consignado", parcelaAtual: 101, parcelasPagas: 30, parcelasEmAberto: 54, saldo: 4005.94, troco: 2323.71, novoPrazo: 108, valorCredito: 6329.65 }] },
          margemComplementar: { ano: 2027, valor: 4480.34, parcela: 105.83, prazo: 96, banco: "FACTA" },
          margem: 439.75,
          beneficios: [
            { chave: "REF", papel: "REF" as const, especie: "Pensão por morte", nbFinal: "1200", margem: 334.4,
              novo: { prazo: 96, parcela: 334.4, valorLiberado: 14156.89, taxaMensal: 1.85, banco: "FACTA" } },
            { chave: "SEC", papel: "SEC" as const, especie: "Aposentadoria por idade", nbFinal: "2290", margem: 105.35,
              novo: { prazo: 96, parcela: 105.35, valorLiberado: 4460.02, taxaMensal: 1.85, banco: "FACTA" } }] },
      } : {}),
      // CPF terminado em 02: 7 contratos para portar num benefício e 1 no outro (Minha mesa: portabilidade recolhível)
      ...(d.endsWith("02") ? {
        ofertas: [{ prazo: 84, parcela: 26.83, valorLiberado: 1183.33, taxaMensal: 1.85, banco: "HAPPY" }, { prazo: 72, parcela: 26.83, valorLiberado: 1078.92, taxaMensal: 1.85, banco: "HAPPY" }],
        margemDisponivel: 26.83,
        analise: { caminho: "PORTABILIDADE" as const, perfil: "ENDIVIDADO", precisaExtrato: true, refin: null, margem: 26.83,
          portabilidade: { banco: "QI TECH", troco: 28619.69, saldo: 60000, contratos: [
            ...[[393.16, 42, 42, 12349.61, 4974.79, "Banco Paraná"], [363.41, 42, 42, 11415.13, 4598.35, "Banrisul"], [257.92, 42, 42, 8101.56, 3263.56, "C6"],
              [249.23, 42, 42, 7828.6, 3153.6, "Pan"], [238, 46, 38, 5617.27, 4870.08, "Itaú"], [179.02, 42, 42, 5623.22, 2265.21, "Daycoval"], [151.4, 50, 34, 3980.1, 2747.05, "BMG"]]
              .map(([p, pg, ab, sd, tr, b], i) => ({ id: `p${i}`, beneficio: "REF", bancoAtual: b as string, parcelaAtual: p as number, parcelasPagas: pg as number, parcelasEmAberto: ab as number,
                saldo: sd as number, troco: tr as number, novoPrazo: 108, valorCredito: (sd as number) + (tr as number), tabela: "QI INSS PORT",
                // 30/12: bancos que o motor ranqueou por contrato (só o time recebe)
                opcoes: [{ banco: "QI TECH", tabela: "QI INSS PORT", novoPrazo: 108, troco: tr as number, taxa: 1.66, doMotor: true },
                  ...(i % 3 === 0 ? [{ banco: "BANRISUL", tabela: "BRS PORT 96", novoPrazo: 96, troco: Math.round((tr as number) * 108) / 100, taxa: null, doMotor: false },
                    { banco: "C6", tabela: "C6 PORT", novoPrazo: 108, troco: Math.round((tr as number) * 91) / 100, taxa: 1.72, doMotor: false }] : [])] })),
            { id: "s0", beneficio: "SEC", bancoAtual: "Mercantil", parcelaAtual: 105.35, parcelasPagas: 30, parcelasEmAberto: 54, saldo: 4005.94, troco: 2747.05, novoPrazo: 108, valorCredito: 6752.99 }] },
          margemComplementar: { ano: 2027, valor: 1483.69, parcela: 33.64, prazo: 108, banco: "HAPPY" },
          beneficios: [{ chave: "REF", papel: "REF" as const, especie: "Pensão por morte", nbFinal: "1548", margem: 26.83, novo: null },
            { chave: "SEC", papel: "SEC" as const, especie: "Aposentadoria por idade", nbFinal: "3190", margem: 0, novo: null }] },
      } : {}),
      // CPF terminado em 01: endividado sem nenhuma oferta hoje, só o aumento do reajuste
      ...(d.endsWith("01") ? {
        ofertas: [], margemDisponivel: 0,
        analise: { caminho: "SEM_OPCAO" as const, perfil: "ENDIVIDADO", motivo: "Margem toda comprometida e sem portabilidade vantajosa hoje.",
          margemComplementar: { ano: 2027, valor: 3540.25, parcela: 79.64, prazo: 108, banco: null },
          // 30/12: dois benefícios, um aumento por benefício (como no Gerar pedido do painel)
          beneficios: [{ chave: "REF", papel: "REF" as const, especie: "Pensão por morte", nbFinal: "6931", margem: 1, novo: null,
              aumento: { ano: 2027, valor: 1939.57, parcela: 43.7, prazo: 108, banco: "ICRED", tabela: "ICRED INSS NOVO AUMENTO TAB NORMAL 108X", recebeEm: "20/01" } },
            { chave: "SEC", papel: "SEC" as const, especie: "Aposentadoria por invalidez", nbFinal: "5690", margem: 0.01, novo: null,
              aumento: { ano: 2027, valor: 1600.68, parcela: 35.94, prazo: 108, banco: "FACTA", tabela: "FACTA MARGEM COMPLEMENTAR 108X", recebeEm: "20/01" } }] },
      } : {}),
    };
  },

  /** POST /api/portal/pedidos */
  async emitirPedido(_: {
    linhas?: LinhaSelecionada[];
    bancos?: Record<string, DadosBancarios>;
    simulacaoId: string;
    celular: string;
    prazo: number;
    valor?: number;
    cliente: DadosCliente;
    banco: DadosBancarios;
    documentos: TipoDocumento[];
    observacao?: string;
    reversao?: { contrato: string; motivo: string; nota: string };
  }) {
    await espera(1000);
    const faltam = (["DOCUMENTO_PESSOAL", "EXTRATO_INSS"] as TipoDocumento[]).filter((t) => !_.documentos.includes(t));
    return { protocolo: `CC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`, faltamDocumentos: faltam };
  },

  /** POST /api/portal/pedidos/analise (sem empréstimo novo: mesa analisa portabilidade/refin pelo extrato) */
  async pedirAnalise(_: { simulacaoId: string; celular: string; nome?: string; observacao?: string }) {
    await espera(900);
    return { protocolo: `CC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`, status: "RECEBIDO" };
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

  async sair() {
    return { ok: true };
  },

  async linkCliente(_protocolo: string) {
    await espera();
    return { url: `${window.location.origin}/cliente/?t=exemplo` };
  },

  /** Painel calculado a partir da lista de pedidos (nos dois modos). */
  async painel(): Promise<Painel> {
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

export const api: typeof exemplo = MODO_REAL ? { ...exemplo, ...real } : exemplo;
