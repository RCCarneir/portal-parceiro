/**
 * ACESSOS (16/12): autocadastro do parceiro, aprovação do time, links de senha e "Minha equipe".
 * Motor: /api/portal/cadastro*, /senha/*, /acessos/*, /parceiro/equipe* (acessos_parceiro.py).
 * Em modo exemplo, dados inventados só para ver as telas.
 */
import { MODO_REAL } from "./api";

export type TipoDocParceiro = "CARTAO_CNPJ" | "CONTRATO_SOCIAL" | "RG_CNH" | "CERTIFICADO";
export const DOCS_PARCEIRO: { tipo: TipoDocParceiro; rotulo: string; obrigatorio: boolean; ajuda: string }[] = [
  { tipo: "CARTAO_CNPJ", rotulo: "Cartão CNPJ ou CCMEI", obrigatorio: true, ajuda: "Tire no site da Receita Federal." },
  { tipo: "CONTRATO_SOCIAL", rotulo: "Contrato social", obrigatorio: true, ajuda: "Ou a última alteração contratual. MEI envia o CCMEI de novo." },
  { tipo: "RG_CNH", rotulo: "RG ou CNH do responsável", obrigatorio: true, ajuda: "Frente e verso no mesmo arquivo, ou a CNH digital em PDF." },
  { tipo: "CERTIFICADO", rotulo: "Certificados", obrigatorio: false, ajuda: "Certificação de correspondente (FEBRABAN/ABECIP), se tiver." },
];

export interface DocEnvio { tipo: TipoDocParceiro; nome: string; mime: string; base64: string }

/** Dados básicos do time (21/12). Só gestão vê (Acessos + Financeiro). */
export type TipoDocTime = "RG_CNH" | "COMPROVANTE" | "CONTRATO" | "OUTRO";
export const DOCS_TIME: { tipo: TipoDocTime; rotulo: string }[] = [
  { tipo: "RG_CNH", rotulo: "RG ou CNH" }, { tipo: "COMPROVANTE", rotulo: "Comprovante de residência" },
  { tipo: "CONTRATO", rotulo: "Contrato" }, { tipo: "OUTRO", rotulo: "Outro" }];
export interface DocTime { id: number; tipo: TipoDocTime; rotulo: string; nome: string; mime: string; tamanho: number; enviadoPor?: string | null; criadoEm: string }
export interface DadosTime {
  nomeCompleto: string; cpf: string; nascimento: string; celular: string;
  atualizadoPor?: string | null; atualizadoEm?: string | null; documentos: DocTime[];
}
export interface NovoCadastro {
  nome: string; cpf: string; nascimento: string; nomeMae: string; email: string; celular: string;
  cnpj: string; razaoSocial: string; nomeFantasia: string; cidadeUf: string;
  termoVersao: string; aceite: boolean; documentos: DocEnvio[]; site?: string;
}
export interface DocCadastro { id: number; tipo: TipoDocParceiro; rotulo: string; nome: string; mime: string; tamanho: number }
export interface Cadastro {
  id: number; protocolo: string; status: "PENDENTE" | "APROVADO" | "RECUSADO";
  nome: string; cpf: string; nascimento: string; nomeMae: string; email: string; celular: string;
  cnpj: string; razaoSocial: string; nomeFantasia: string; cidadeUf: string;
  termoVersao: string; termoAceitoEm: string; ip: string; criadoEm: string;
  analisadoPor?: string | null; analisadoEm?: string | null; motivo?: string | null; organizacaoId?: number | null;
  formalizacaoLink: string; formalizacaoEm?: string | null; assinadoEm?: string | null;
  documentos: DocCadastro[];
}
export type Aba = "mesa" | "vendas" | "gestao" | "funil" | "financeiro" | "comissoes" | "minha_producao" | "acessos";
export const TODAS_ABAS: Aba[] = ["mesa", "vendas", "gestao", "funil", "financeiro", "comissoes", "minha_producao", "acessos"];
export interface MinhasAbas { perfil: string | null; abas: Aba[]; personalizado: boolean }
export interface UsuarioAcesso {
  id: number; nome: string; email: string; equipe: boolean; ativo: boolean;
  perfil?: string | null; abas?: Aba[]; abasPersonalizadas?: boolean;
  organizacaoId: number | null; organizacao: string | null; papel: "GESTOR" | "AGENTE" | null;
  ultimoAcesso: string | null; criadoEm: string; aguardandoSenha: boolean;
}
export interface ListaUsuarios {
  usuarios: UsuarioAcesso[]; organizacoes: OrgAcesso[];
  catalogoAbas?: { chave: Aba; rotulo: string }[]; padraoPerfil?: Record<string, Aba[]>;
}
export interface OrgAcesso { id: number; nome: string; cnpj: string; ativa: boolean; limite: number }
export interface LinkSenha { link: string; validoHoras: number; celular?: string; nome?: string }
export interface MembroEquipe { id: number; nome: string; email: string; papel: "GESTOR" | "AGENTE"; ativo: boolean; ultimoAcesso: string | null; eu: boolean }

const MENSAGENS: Record<string, string> = {
  termo_obrigatorio: "Leia e aceite o termo para continuar.",
  nome_obrigatorio: "Informe o nome completo.",
  nome_mae_obrigatorio: "Informe o nome da mãe.",
  cpf_invalido: "Confira o CPF.",
  cnpj_invalido: "Confira o CNPJ.",
  nascimento_invalido: "Confira a data de nascimento.",
  email_invalido: "Confira o e-mail.",
  celular_invalido: "Informe o celular com DDD.",
  razao_social_obrigatoria: "Informe a razão social.",
  nome_fantasia_obrigatorio: "Informe o nome fantasia.",
  documentos_incompletos: "Envie o cartão CNPJ, o contrato social e o RG ou a CNH.",
  formato_nao_aceito: "Envie PDF ou foto (JPG, PNG).",
  arquivo_grande_demais: "Cada arquivo pode ter até 8 MB.",
  muitos_cadastros: "Muitos cadastros deste endereço hoje. Tente amanhã ou fale com a Carrera Carneiro.",
  cadastro_em_analise: "Já existe um cadastro com estes dados em análise. Aguarde o nosso contato.",
  email_ja_cadastrado: "Este e-mail já tem acesso ao portal.",
  link_invalido_ou_vencido: "Este link já foi usado ou venceu. Peça um novo a quem te cadastrou.",
  senha_fraca: "A senha precisa de 8 caracteres ou mais, com letras e números.",
  contrato_nao_assinado: "Marque o contrato como assinado antes de aprovar.",
  link_invalido: "Cole o link completo, começando com https://",
  motivo_obrigatorio: "Escreva o motivo da recusa.",
  somente_gestao: "Só a gestão pode cuidar dos acessos.",
  somente_gestor: "Só o gestor da empresa pode cuidar da equipe.",
  organizacao_obrigatoria: "Escolha a empresa e o papel.",
  nao_desativa_a_si_mesmo: "Você não pode desativar o seu próprio acesso.",
  limite_de_agentes: "Limite de 30 pessoas por empresa. Fale com a Carrera Carneiro.",
  nao_tira_o_proprio_acesso: "Você não pode tirar a aba Acessos de você mesmo.",
  sem_acesso_a_aba: "Seu perfil não tem acesso a esta aba.",
  nome_completo_invalido: "Informe o nome completo (nome e sobrenome).",
  tipo_de_documento_invalido: "Escolha o tipo do documento.",
  arquivo_invalido: "Não consegui ler o arquivo.",
  documentos_demais: "Limite de 12 documentos por pessoa. Exclua algum antes.",
  usuario_nao_encontrado: "Usuário não encontrado.",
  cadastro_ja_analisado: "Este cadastro já foi analisado por outra pessoa. Atualize a tela.",
};

export class ErroAcesso extends Error {
  constructor(public status: number, public codigo: string) {
    super(MENSAGENS[codigo] ?? "Não foi possível concluir agora. Tente de novo em instantes.");
  }
}

async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/portal${caminho}`, {
      method: corpo !== undefined ? "POST" : "GET",
      credentials: "same-origin",
      headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ErroAcesso(0, "sem_conexao");
  }
  if (r.ok) return (await r.json()) as T;
  let codigo = "";
  try { const d = (await r.json())?.detail; codigo = typeof d === "string" ? d : ""; } catch {}
  throw new ErroAcesso(r.status, codigo);
}

export function lerArquivo(tipo: TipoDocParceiro, arquivo: File): Promise<DocEnvio> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok({ tipo, nome: arquivo.name, mime: arquivo.type || "application/octet-stream", base64: String(r.result) });
    r.onerror = () => falha(new Error("Não foi possível ler o arquivo."));
    r.readAsDataURL(arquivo);
  });
}

/** Link para abrir o documento do cadastro (o motor devolve o arquivo; o Apache repassa o cookie). */
export const urlDocumento = (cid: number, did: number) => `/api/portal/acessos/cadastros/${cid}/documentos/${did}`;
export const urlDocTime = (uid: number, did: number) => `/api/portal/acessos/usuarios/${uid}/documentos/${did}`;

/** Mensagem pronta para mandar o link de senha pelo WhatsApp. */
export function linkWhatsapp(celular: string | undefined, nome: string | undefined, link: string) {
  const primeiro = (nome || "").split(" ")[0];
  const texto = `Olá${primeiro ? ` ${primeiro}` : ""}! Seu acesso ao Portal do Parceiro da Carrera Carneiro está liberado. ` +
    `Crie a sua senha por este link (vale por 3 dias e só pode ser usado uma vez): ${link}`;
  const num = (celular || "").replace(/\D/g, "");
  return `https://wa.me/${num ? `55${num}` : ""}?text=${encodeURIComponent(texto)}`;
}

// ------------------------------------------------------------------ real
const real = {
  termo: () => chamar<{ versao: string; texto: string }>("/cadastro/termo"),
  cadastrar: (c: NovoCadastro) => chamar<{ ok: boolean; protocolo: string }>("/cadastro", c),
  verLink: (t: string) => chamar<{ nome: string; email: string; finalidade: "CRIAR" | "REDEFINIR" }>(`/senha/link?t=${encodeURIComponent(t)}`),
  definirSenha: (token: string, senha: string) => chamar<{ ok: boolean; email: string }>("/senha/definir", { token, senha }),
  cadastros: (status: Cadastro["status"]) => chamar<{ contagem: Partial<Record<Cadastro["status"], number>>; cadastros: Cadastro[] }>(`/acessos/cadastros?status=${status}`),
  formalizacao: (id: number, d: { link?: string; assinado?: boolean }) => chamar<Cadastro>(`/acessos/cadastros/${id}/formalizacao`, d),
  aprovar: (id: number) => chamar<LinkSenha & { organizacaoId: number }>(`/acessos/cadastros/${id}/aprovar`, {}),
  recusar: (id: number, motivo: string) => chamar<{ ok: boolean }>(`/acessos/cadastros/${id}/recusar`, { motivo }),
  usuarios: () => chamar<ListaUsuarios>("/acessos/usuarios"),
  eu: () => chamar<MinhasAbas>("/acessos/eu"),
  mudarAbas: (uid: number, abas: Aba[] | null) => chamar<MinhasAbas>(`/acessos/usuarios/${uid}/abas`, { abas }),
  criarUsuario: (d: { nome: string; email: string; equipe: boolean; organizacaoId?: number; papel?: string }) => chamar<LinkSenha>("/acessos/usuarios", d),
  criarParceiro: (d: { nomeFantasia: string; cnpj: string; nome: string; email: string; limite: number }) => chamar<LinkSenha>("/acessos/parceiros", d),
  novoLink: (uid: number) => chamar<LinkSenha>(`/acessos/usuarios/${uid}/link`, {}),
  ativar: (uid: number, ativo: boolean) => chamar<{ ok: boolean }>(`/acessos/usuarios/${uid}/ativo`, { ativo }),
  ajustarOrg: (oid: number, d: { limite?: number; ativa?: boolean }) => chamar<{ ok: boolean }>(`/acessos/organizacoes/${oid}`, d),
  minhaEquipe: () => chamar<MembroEquipe[]>("/parceiro/equipe"),
  convidar: (nome: string, email: string) => chamar<LinkSenha>("/parceiro/equipe", { nome, email }),
  linkAgente: (uid: number) => chamar<LinkSenha>(`/parceiro/equipe/${uid}/link`, {}),
  ativarAgente: (uid: number, ativo: boolean) => chamar<{ ok: boolean }>(`/parceiro/equipe/${uid}/ativo`, { ativo }),
  dadosTime: (uid: number) => chamar<DadosTime>(`/acessos/usuarios/${uid}/dados`),
  gravarDadosTime: (uid: number, d: { nomeCompleto: string; cpf: string; nascimento: string; celular: string }) => chamar<DadosTime>(`/acessos/usuarios/${uid}/dados`, d),
  anexarDocTime: (uid: number, d: { tipo: TipoDocTime; nome: string; mime: string; base64: string }) => chamar<DadosTime>(`/acessos/usuarios/${uid}/documentos`, d),
  excluirDocTime: (uid: number, did: number) => chamar<DadosTime>(`/acessos/usuarios/${uid}/documentos/${did}/excluir`, {}),
};

// ------------------------------------------------------------------ exemplo
const espera = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const LINK = "https://acesso.carreracarneiro.com.br/criar-senha?t=exemplo";
const agora = () => new Date().toISOString().slice(0, 19);
let cadsEx: Cadastro[] = [
  {
    id: 7, protocolo: "PC00007", status: "PENDENTE", nome: "Maria Aparecida Souza", cpf: "52998224725", nascimento: "1980-05-02",
    nomeMae: "Ana Souza", email: "maria@clinicasorriso.com.br", celular: "41988887777", cnpj: "11222333000181",
    razaoSocial: "Clínica Sorriso Ltda", nomeFantasia: "Clínica Sorriso", cidadeUf: "Curitiba/PR", termoVersao: "2026-12-16-rascunho",
    termoAceitoEm: "2026-12-16T10:12:00", ip: "200.100.10.1", criadoEm: "2026-12-16T10:12:00", formalizacaoLink: "",
    documentos: [
      { id: 1, tipo: "CARTAO_CNPJ", rotulo: "Cartão CNPJ", nome: "cartao_cnpj.pdf", mime: "application/pdf", tamanho: 120000 },
      { id: 2, tipo: "CONTRATO_SOCIAL", rotulo: "Contrato social", nome: "contrato.pdf", mime: "application/pdf", tamanho: 890000 },
      { id: 3, tipo: "RG_CNH", rotulo: "RG ou CNH", nome: "cnh.jpg", mime: "image/jpeg", tamanho: 410000 },
    ],
  },
];
let usuariosEx: UsuarioAcesso[] = [
  { id: 1, nome: "Robson Carrera", email: "robson@carreracarneiro.com.br", equipe: true, ativo: true, perfil: "GESTOR", abas: ["mesa", "vendas", "gestao", "funil", "financeiro", "comissoes", "minha_producao", "acessos"], abasPersonalizadas: false, organizacaoId: null, organizacao: null, papel: null, ultimoAcesso: "2026-12-16T09:00:00", criadoEm: "2026-12-10T09:00:00", aguardandoSenha: false },
  { id: 2, nome: "Maiara Back", email: "maiara@carreracarneiro.com.br", equipe: true, ativo: true, perfil: "BACK", abas: ["mesa", "gestao", "minha_producao"], abasPersonalizadas: false, organizacaoId: null, organizacao: null, papel: null, ultimoAcesso: "2026-12-16T08:10:00", criadoEm: "2026-12-11T09:00:00", aguardandoSenha: false },
  { id: 3, nome: "Paulo Lima", email: "paulo@oticacentral.com.br", equipe: false, ativo: true, organizacaoId: 1, organizacao: "Ótica Central", papel: "GESTOR", ultimoAcesso: null, criadoEm: "2026-12-15T09:00:00", aguardandoSenha: true },
];
const CATALOGO_EX: { chave: Aba; rotulo: string }[] = [
  { chave: "mesa", rotulo: "Mesa" }, { chave: "vendas", rotulo: "Vendas (Minha mesa)" }, { chave: "gestao", rotulo: "Gestão (Mesa e vendas)" },
  { chave: "funil", rotulo: "Funil" }, { chave: "financeiro", rotulo: "Financeiro" }, { chave: "comissoes", rotulo: "Comissões" },
  { chave: "minha_producao", rotulo: "Minha produção" }, { chave: "acessos", rotulo: "Acessos" }];
const PADRAO_EX: Record<string, Aba[]> = {
  GESTOR: TODAS_ABAS, SUPERVISAO: ["mesa", "vendas", "gestao", "funil", "minha_producao", "acessos"],
  FINANCEIRO: ["mesa", "financeiro", "comissoes", "minha_producao"], BACK: ["mesa", "gestao", "minha_producao"],
  VENDAS: ["mesa", "vendas", "minha_producao"] };
const orgsEx: OrgAcesso[] = [{ id: 1, nome: "Ótica Central", cnpj: "11444777000161", ativa: true, limite: 60 }];
let equipeEx: MembroEquipe[] = [
  { id: 3, nome: "Paulo Lima", email: "paulo@oticacentral.com.br", papel: "GESTOR", ativo: true, ultimoAcesso: agora(), eu: true },
  { id: 4, nome: "Joana Reis", email: "joana@oticacentral.com.br", papel: "AGENTE", ativo: true, ultimoAcesso: null, eu: false },
];

const dadosEx: Record<number, DadosTime> = {
  2: { nomeCompleto: "Maiara Back da Silva", cpf: "52998224725", nascimento: "1995-03-12", celular: "41999998888", atualizadoPor: "Robson", atualizadoEm: "2026-12-20T10:00:00",
    documentos: [{ id: 1, tipo: "RG_CNH", rotulo: "RG ou CNH", nome: "cnh_maiara.pdf", mime: "application/pdf", tamanho: 230000, enviadoPor: "Robson", criadoEm: "2026-12-20T10:01:00" }] },
};

const exemplo: typeof real = {
  termo: async () => ({ versao: "exemplo", texto: "TERMO DE PARCERIA E RESPONSABILIDADE (exemplo)\n\n1. As informações enviadas são verdadeiras.\n\n2. Só simula com autorização do cliente (LGPD).\n\n3. Responde pelos atos da sua equipe no portal." }),
  cadastrar: async () => { await espera(900); return { ok: true, protocolo: "PC00008" }; },
  verLink: async () => { await espera(); return { nome: "Maria", email: "maria@clinicasorriso.com.br", finalidade: "CRIAR" }; },
  definirSenha: async () => { await espera(); return { ok: true, email: "maria@clinicasorriso.com.br" }; },
  cadastros: async (status) => { await espera(); return { contagem: { PENDENTE: cadsEx.filter((c) => c.status === "PENDENTE").length }, cadastros: cadsEx.filter((c) => c.status === status) }; },
  formalizacao: async (id, d) => {
    await espera();
    cadsEx = cadsEx.map((c) => c.id !== id ? c : { ...c, ...(d.link !== undefined ? { formalizacaoLink: d.link, formalizacaoEm: d.link ? agora() : null } : {}), ...(d.assinado !== undefined ? { assinadoEm: d.assinado ? agora() : null } : {}) });
    return cadsEx.find((c) => c.id === id)!;
  },
  aprovar: async (id) => {
    await espera(); const c = cadsEx.find((x) => x.id === id)!;
    if (!c.assinadoEm) throw new ErroAcesso(409, "contrato_nao_assinado");
    cadsEx = cadsEx.map((x) => x.id === id ? { ...x, status: "APROVADO", analisadoPor: "Você", analisadoEm: agora() } : x);
    return { link: LINK, validoHoras: 72, celular: c.celular, nome: c.nome, organizacaoId: 2 };
  },
  recusar: async (id, motivo) => { await espera(); cadsEx = cadsEx.map((x) => x.id === id ? { ...x, status: "RECUSADO", motivo, documentos: [] } : x); return { ok: true }; },
  usuarios: async () => { await espera(); return { usuarios: usuariosEx, organizacoes: orgsEx, catalogoAbas: CATALOGO_EX, padraoPerfil: PADRAO_EX }; },
  eu: async () => ({ perfil: "GESTOR", abas: TODAS_ABAS, personalizado: false }),
  mudarAbas: async (uid, abas) => {
    await espera(); const u = usuariosEx.find((x) => x.id === uid)!;
    const novas = abas ?? PADRAO_EX[u.perfil ?? ""] ?? ["mesa", "minha_producao"];
    usuariosEx = usuariosEx.map((x) => x.id === uid ? { ...x, abas: novas, abasPersonalizadas: abas !== null } : x);
    return { perfil: u.perfil ?? null, abas: novas, personalizado: abas !== null };
  },
  criarUsuario: async (d) => {
    await espera(); usuariosEx = [...usuariosEx, { id: Date.now(), nome: d.nome, email: d.email, equipe: d.equipe, ativo: true, organizacaoId: d.organizacaoId ?? null, organizacao: orgsEx.find((o) => o.id === d.organizacaoId)?.nome ?? null, papel: d.equipe ? null : (d.papel as "GESTOR" | "AGENTE"), ultimoAcesso: null, criadoEm: agora(), aguardandoSenha: true }];
    return { link: LINK, validoHoras: 72, nome: d.nome };
  },
  criarParceiro: async (d) => {
    await espera(); const id = orgsEx.length + 1; orgsEx.push({ id, nome: d.nomeFantasia, cnpj: d.cnpj, ativa: true, limite: d.limite });
    usuariosEx = [...usuariosEx, { id: Date.now(), nome: d.nome, email: d.email, equipe: false, ativo: true, organizacaoId: id, organizacao: d.nomeFantasia, papel: "GESTOR", ultimoAcesso: null, criadoEm: agora(), aguardandoSenha: true }];
    return { link: LINK, validoHoras: 72, nome: d.nome };
  },
  novoLink: async () => { await espera(); return { link: LINK, validoHoras: 72 }; },
  ativar: async (uid, ativo) => { await espera(); usuariosEx = usuariosEx.map((u) => u.id === uid ? { ...u, ativo } : u); return { ok: true }; },
  ajustarOrg: async (oid, d) => { await espera(); const o = orgsEx.find((x) => x.id === oid); if (o) Object.assign(o, d.limite !== undefined ? { limite: d.limite } : {}, d.ativa !== undefined ? { ativa: d.ativa } : {}); return { ok: true }; },
  minhaEquipe: async () => { await espera(); return equipeEx; },
  convidar: async (nome, email) => { await espera(); equipeEx = [...equipeEx, { id: Date.now(), nome, email, papel: "AGENTE", ativo: true, ultimoAcesso: null, eu: false }]; return { link: LINK, validoHoras: 72, nome }; },
  linkAgente: async () => { await espera(); return { link: LINK, validoHoras: 72 }; },
  ativarAgente: async (uid, ativo) => { await espera(); equipeEx = equipeEx.map((m) => m.id === uid ? { ...m, ativo } : m); return { ok: true }; },
  dadosTime: async (uid) => { await espera(); return dadosEx[uid] ?? { nomeCompleto: "", cpf: "", nascimento: "", celular: "", documentos: [] }; },
  gravarDadosTime: async (uid, d) => {
    await espera(); const cpf = d.cpf.replace(/\D/g, "");
    if (cpf && cpf.length !== 11) throw new ErroAcesso(422, "cpf_invalido");
    dadosEx[uid] = { ...(dadosEx[uid] ?? { documentos: [] }), ...d, cpf, celular: d.celular.replace(/\D/g, ""), atualizadoPor: "Você", atualizadoEm: agora() };
    return dadosEx[uid];
  },
  anexarDocTime: async (uid, d) => {
    await espera(); const atual = dadosEx[uid] ?? { nomeCompleto: "", cpf: "", nascimento: "", celular: "", documentos: [] };
    dadosEx[uid] = { ...atual, documentos: [...atual.documentos, { id: Date.now(), tipo: d.tipo, rotulo: DOCS_TIME.find((x) => x.tipo === d.tipo)?.rotulo ?? d.tipo, nome: d.nome, mime: d.mime, tamanho: Math.round(d.base64.length * 0.75), enviadoPor: "Você", criadoEm: agora() }] };
    return dadosEx[uid];
  },
  excluirDocTime: async (uid, did) => { await espera(); dadosEx[uid] = { ...dadosEx[uid], documentos: dadosEx[uid].documentos.filter((x) => x.id !== did) }; return dadosEx[uid]; },
};

export const apiAcessos = MODO_REAL ? real : exemplo;

/**
 * Abas que o usuário logado pode ver (uma chamada por página). Se o motor ainda não tiver /acessos/eu,
 * cai na regra antiga: gestão (GESTOR/FINANCEIRO nas comissões) vê tudo, o resto vê Mesa, Vendas e Minha produção.
 */
let _abas: Promise<Set<Aba>> | undefined;
export function minhasAbas(): Promise<Set<Aba>> {
  _abas ??= apiAcessos.eu().then((r) => new Set(r.abas)).catch(async () => {
    const { apiComissoes } = await import("./comissoes");
    const e = await apiComissoes.eu().catch(() => ({ pode_fechar: false }));
    return new Set<Aba>(e.pode_fechar ? TODAS_ABAS : ["mesa", "vendas", "minha_producao"]);
  });
  return _abas;
}
