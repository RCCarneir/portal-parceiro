"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, ExternalLink, FileText, KeyRound, IdCard, LayoutGrid, Pencil, Plus, Trash2, UserPlus, XCircle } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { CaixaLinkSenha } from "@/components/caixa-link-senha";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { apiAcessos, DOCS_TIME, urlDocTime, urlDocumento, type Aba, type DadosTime, type TipoDocTime, type Cadastro, type LinkSenha, type ListaUsuarios, type OrgAcesso, type UsuarioAcesso } from "@/lib/acessos";
import { apiComissoes, refDe, type Perfil, type Pessoa } from "@/lib/comissoes";
import { dataHora, mascaraCelular, mascaraCnpj, mascaraCpf } from "@/lib/formato";
import { cn } from "@/lib/utils";

type AbaTela = "cadastros" | "parceiros" | "usuarios";
const msg = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir.");

/** ACESSOS (16/12): cadastros novos, parceiros antigos e usuários. Só gestão (GESTOR, SUPERVISÃO, FINANCEIRO). */
export default function Acessos() {
  const [aba, setAba] = useState<AbaTela>("cadastros");
  const [pendentes, setPendentes] = useState<number>();
  const [semPermissao, setSemPermissao] = useState(false);
  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Acessos" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-bold text-titulo">Acessos do portal</h1>
        {semPermissao ? (
          <Card>Só a gestão (gestor, supervisão ou financeiro) cuida dos acessos.</Card>
        ) : (
          <>
            <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl bg-bloco p-1 text-sm">
              {([["cadastros", `Cadastros novos${pendentes ? ` (${pendentes})` : ""}`], ["parceiros", "Parceiros"], ["usuarios", "Usuários"]] as [AbaTela, string][]).map(([k, r]) => (
                <button key={k} role="tab" aria-selected={aba === k} onClick={() => setAba(k)}
                  className={cn("flex-1 whitespace-nowrap rounded-lg px-3 py-2 font-semibold", aba === k ? "bg-white text-marca shadow-sm" : "text-texto hover:text-marca")}>{r}</button>
              ))}
            </div>
            {aba === "cadastros" && <Cadastros aoContar={setPendentes} semPermissao={() => setSemPermissao(true)} />}
            {aba === "parceiros" && <Parceiros />}
            {aba === "usuarios" && <Usuarios />}
          </>
        )}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ cadastros novos
function Cadastros({ aoContar, semPermissao }: { aoContar: (n: number) => void; semPermissao: () => void }) {
  const [status, setStatus] = useState<Cadastro["status"]>("PENDENTE");
  const [lista, setLista] = useState<Cadastro[]>();
  const [erro, setErro] = useState("");
  const carregar = useCallback(() => {
    apiAcessos.cadastros(status).then((r) => { setLista(r.cadastros); aoContar(r.contagem.PENDENTE ?? 0); setErro(""); })
      .catch((e) => { if (e?.status === 403) semPermissao(); else setErro(msg(e)); });
  }, [status, aoContar, semPermissao]);
  useEffect(() => { carregar(); }, [carregar]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2 text-sm">
        {(["PENDENTE", "APROVADO", "RECUSADO"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cn("rounded-full border px-3 py-1 font-semibold", status === s ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
            {{ PENDENTE: "Pendentes", APROVADO: "Aprovados", RECUSADO: "Recusados" }[s]}
          </button>
        ))}
      </div>
      {erro && <p className="text-sm text-erro">{erro}</p>}
      {lista?.length === 0 && <Card className="text-sm">Nenhum cadastro {status === "PENDENTE" ? "esperando análise" : "aqui"}.</Card>}
      {lista?.map((c) => <FichaCadastro key={c.id} c={c} mudou={carregar} />)}
      <p className="text-xs text-texto/70">Link público do autocadastro: <span className="font-mono">/cadastro</span>. Mande para quem quer ser parceiro.</p>
    </div>
  );
}

function FichaCadastro({ c: inicial, mudou }: { c: Cadastro; mudou: () => void }) {
  const [c, setC] = useState(inicial);
  const [link, setLink] = useState(inicial.formalizacaoLink);
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [liberado, setLiberado] = useState<LinkSenha>();
  useEffect(() => { setC(inicial); setLink(inicial.formalizacaoLink); }, [inicial]);

  async function fazer(nome: string, f: () => Promise<void>) {
    setErro(""); setOcupado(nome);
    try { await f(); } catch (e) { setErro(msg(e)); } finally { setOcupado(""); }
  }
  const pendente = c.status === "PENDENTE";

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-titulo">{c.nomeFantasia}</p>
          <p className="text-sm">{c.razaoSocial} · CNPJ {mascaraCnpj(c.cnpj)}{c.cidadeUf ? ` · ${c.cidadeUf}` : ""}</p>
        </div>
        <span className="text-xs text-texto/80">{c.protocolo} · enviado {dataHora(c.criadoEm)}</span>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Linha k="Responsável" v={c.nome} /><Linha k="CPF" v={mascaraCpf(c.cpf)} />
        <Linha k="Nascimento" v={c.nascimento?.split("-").reverse().join("/")} /><Linha k="Nome da mãe" v={c.nomeMae} />
        <Linha k="E-mail" v={c.email} /><Linha k="Celular" v={mascaraCelular(c.celular)} />
        <Linha k="Termo" v={`versão ${c.termoVersao}, aceito ${dataHora(c.termoAceitoEm)}${c.ip ? ` (IP ${c.ip})` : ""}`} />
      </dl>
      {c.documentos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {c.documentos.map((d) => (
            <a key={d.id} href={urlDocumento(c.id, d.id)} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-borda bg-white px-3 py-2 text-sm font-semibold text-marca hover:bg-gelo">
              <FileText className="h-4 w-4" /> {d.rotulo}
            </a>
          ))}
        </div>
      )}

      {pendente ? (
        <div className="space-y-3 rounded-xl bg-bloco p-3">
          <p className="text-sm font-bold text-titulo">Contrato de parceria (ZapSign ou Autentique)</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px] flex-1">
              <Campo rotulo="Link de formalização" name={`link-${c.id}`} placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
            </div>
            <Button variante="secundario" className="h-12" carregando={ocupado === "link"} disabled={link === c.formalizacaoLink}
              onClick={() => fazer("link", async () => setC(await apiAcessos.formalizacao(c.id, { link })))}>Salvar link</Button>
            {c.formalizacaoLink && (
              <a href={c.formalizacaoLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-1 px-2 text-sm font-semibold text-marca hover:underline">
                Abrir <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
          <label className="flex items-center gap-3 text-sm text-titulo">
            <input type="checkbox" className="h-5 w-5" checked={!!c.assinadoEm} disabled={!!ocupado}
              onChange={(e) => fazer("assinado", async () => setC(await apiAcessos.formalizacao(c.id, { assinado: e.target.checked })))} />
            Contrato assinado{c.assinadoEm ? ` em ${dataHora(c.assinadoEm)}` : ""}
          </label>
        </div>
      ) : (
        <p className={cn("rounded-lg px-3 py-2 text-sm", c.status === "APROVADO" ? "bg-sucesso-suave text-sucesso-texto" : "bg-erro-suave text-erro")}>
          {c.status === "APROVADO" ? "Aprovado" : "Recusado"} por {c.analisadoPor} em {c.analisadoEm ? dataHora(c.analisadoEm) : "-"}{c.motivo ? `: ${c.motivo}` : ""}
          {c.formalizacaoLink && <> · <a href={c.formalizacaoLink} target="_blank" rel="noopener noreferrer" className="underline">contrato</a></>}
        </p>
      )}

      {liberado && <CaixaLinkSenha l={liberado} aoFechar={() => { setLiberado(undefined); mudou(); }} />}
      {erro && <p className="text-sm text-erro">{erro}</p>}

      {pendente && (
        recusando ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px] flex-1"><Campo rotulo="Motivo da recusa" name={`motivo-${c.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
            <Button variante="secundario" className="h-12" onClick={() => setRecusando(false)}>Cancelar</Button>
            <Button className="h-12 bg-erro hover:bg-erro/90" carregando={ocupado === "recusar"}
              onClick={() => fazer("recusar", async () => { await apiAcessos.recusar(c.id, motivo); mudou(); })}>Recusar</Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button carregando={ocupado === "aprovar"} disabled={!c.assinadoEm}
              onClick={() => fazer("aprovar", async () => { const l = await apiAcessos.aprovar(c.id); setLiberado(l); setC({ ...c, status: "APROVADO", analisadoPor: "você", analisadoEm: new Date().toISOString().slice(0, 19) }); })}>
              <CheckCircle2 className="h-5 w-5" /> Aprovar e liberar acesso
            </Button>
            <Button variante="secundario" onClick={() => setRecusando(true)}><XCircle className="h-5 w-5" /> Recusar</Button>
            {!c.assinadoEm && <p className="self-center text-xs text-texto/80">Aprovar libera depois do contrato assinado.</p>}
          </div>
        )
      )}
    </Card>
  );
}

function Linha({ k, v }: { k: string; v?: string | null }) {
  return <div className="flex gap-2"><dt className="shrink-0 text-texto/80">{k}:</dt><dd className="break-words font-medium text-titulo">{v || "-"}</dd></div>;
}

// ------------------------------------------------------------------ parceiros (antigos e ativos)
function Parceiros() {
  const [dados, setDados] = useState<{ usuarios: UsuarioAcesso[]; organizacoes: OrgAcesso[] }>();
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ nomeFantasia: "", cnpj: "", nome: "", email: "", limite: "60" });
  const [liberado, setLiberado] = useState<LinkSenha>();
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const carregar = useCallback(() => { apiAcessos.usuarios().then(setDados).catch((e) => setErro(msg(e))); }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function criar(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOcupado(true);
    try {
      setLiberado(await apiAcessos.criarParceiro({ ...f, cnpj: f.cnpj.replace(/\D/g, ""), limite: Number(f.limite) || 60 }));
      setNovo(false); setF({ nomeFantasia: "", cnpj: "", nome: "", email: "", limite: "60" }); carregar();
    } catch (e2) { setErro(msg(e2)); } finally { setOcupado(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">Parceiros antigos entram aqui direto, sem autocadastro.</p>
        <Button className="h-11 text-base" onClick={() => setNovo(!novo)}><Plus className="h-5 w-5" /> Novo parceiro</Button>
      </div>
      {liberado && <CaixaLinkSenha l={liberado} titulo="Parceiro criado" aoFechar={() => setLiberado(undefined)} />}
      {novo && (
        <Card>
          <form onSubmit={criar} className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome fantasia" name="nf" value={f.nomeFantasia} onChange={(e) => setF({ ...f, nomeFantasia: e.target.value })} required />
            <Campo rotulo="CNPJ (opcional)" name="cnpj" inputMode="numeric" value={f.cnpj} onChange={(e) => setF({ ...f, cnpj: mascaraCnpj(e.target.value) })} />
            <Campo rotulo="Nome do gestor" name="gn" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required />
            <Campo rotulo="E-mail do gestor" name="ge" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
            <Campo rotulo="Simulações por dia" name="lim" inputMode="numeric" value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value.replace(/\D/g, "") })} />
            <div className="flex items-end gap-2"><Button type="submit" className="flex-1" carregando={ocupado}>Criar e gerar link</Button></div>
          </form>
        </Card>
      )}
      {erro && <p className="text-sm text-erro">{erro}</p>}
      {dados?.organizacoes.map((o) => <CartaoOrg key={o.id} o={o} pessoas={dados.usuarios.filter((u) => u.organizacaoId === o.id)} mudou={carregar} />)}
    </div>
  );
}

function CartaoOrg({ o, pessoas, mudou }: { o: OrgAcesso; pessoas: UsuarioAcesso[]; mudou: () => void }) {
  const [limite, setLimite] = useState(String(o.limite));
  const [convite, setConvite] = useState(false);
  const [f, setF] = useState({ nome: "", email: "", papel: "AGENTE" });
  const [liberado, setLiberado] = useState<LinkSenha>();
  const [erro, setErro] = useState("");
  async function fazer(fn: () => Promise<unknown>) { setErro(""); try { await fn(); mudou(); } catch (e) { setErro(msg(e)); } }
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Building2 className="mt-1 h-5 w-5 text-marca" />
          <div><p className="text-lg font-bold text-titulo">{o.nome}</p>{o.cnpj && <p className="text-sm">CNPJ {mascaraCnpj(o.cnpj)}</p>}</div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label className="flex items-center gap-1">Simulações/dia
            <input value={limite} onChange={(e) => setLimite(e.target.value.replace(/\D/g, ""))} onBlur={() => Number(limite) !== o.limite && fazer(() => apiAcessos.ajustarOrg(o.id, { limite: Number(limite) || 0 }))}
              className="h-9 w-16 rounded-lg border border-borda px-2 text-center" inputMode="numeric" />
          </label>
          <button onClick={() => fazer(() => apiAcessos.ajustarOrg(o.id, { ativa: !o.ativa }))}
            className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", o.ativa ? "bg-sucesso-suave text-sucesso-texto" : "bg-erro-suave text-erro")}>
            {o.ativa ? "Ativo" : "Suspenso"}
          </button>
        </div>
      </div>
      <TabelaUsuarios us={pessoas} mudou={mudou} mostrarEmpresa={false} />
      {liberado && <CaixaLinkSenha l={liberado} titulo="Pessoa incluída" aoFechar={() => setLiberado(undefined)} />}
      {convite ? (
        <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); fazer(async () => { setLiberado(await apiAcessos.criarUsuario({ ...f, equipe: false, organizacaoId: o.id })); setConvite(false); setF({ nome: "", email: "", papel: "AGENTE" }); }); }}>
          <Campo rotulo="Nome" name={`n-${o.id}`} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required />
          <Campo rotulo="E-mail" name={`e-${o.id}`} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <label className="space-y-1.5 text-sm font-medium text-titulo">Papel
            <select value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })} className="block h-12 rounded-xl border border-borda bg-white px-3">
              <option value="AGENTE">Agente</option><option value="GESTOR">Gestor</option>
            </select>
          </label>
          <div className="flex items-end"><Button type="submit" className="w-full">Incluir</Button></div>
        </form>
      ) : (
        <Button variante="secundario" className="h-10 text-sm" onClick={() => setConvite(true)}><UserPlus className="h-4 w-4" /> Incluir pessoa</Button>
      )}
      {erro && <p className="text-sm text-erro">{erro}</p>}
    </Card>
  );
}

// ------------------------------------------------------------------ usuários
function Usuarios() {
  const [dados, setDados] = useState<ListaUsuarios>();
  const [filtro, setFiltro] = useState<"equipe" | "parceiros">("equipe");
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ nome: "", email: "" });
  const [liberado, setLiberado] = useState<LinkSenha>();
  const [erro, setErro] = useState("");
  const [pessoas, setPessoas] = useState<Pessoa[]>();
  const carregar = useCallback(() => {
    apiAcessos.usuarios().then(setDados).catch((e) => setErro(msg(e)));
    apiComissoes.pessoas().then((r) => setPessoas(r.pessoas)).catch(() => setPessoas(undefined));
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  // 21/12: quem tem mais de um vínculo vinha repetido; no time cada pessoa aparece uma vez
  const us = (dados?.usuarios ?? []).filter((u, i, todos) => (filtro === "equipe"
    ? u.equipe && todos.findIndex((x) => x.id === u.id) === i
    : !u.equipe));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2 text-sm">
          {(["equipe", "parceiros"] as const).map((k) => (
            <button key={k} onClick={() => setFiltro(k)} className={cn("rounded-full border px-3 py-1 font-semibold", filtro === k ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>
              {k === "equipe" ? "Time Carrera" : "Parceiros"}
            </button>
          ))}
        </div>
        {filtro === "equipe" && <Button className="h-11 text-base" onClick={() => setNovo(!novo)}><UserPlus className="h-5 w-5" /> Novo usuário do time</Button>}
      </div>
      {liberado && <CaixaLinkSenha l={liberado} titulo="Usuário criado" aoFechar={() => setLiberado(undefined)} />}
      {novo && filtro === "equipe" && (
        <Card>
          <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (e) => {
            e.preventDefault(); setErro("");
            try { setLiberado(await apiAcessos.criarUsuario({ ...f, equipe: true })); setNovo(false); setF({ nome: "", email: "" }); carregar(); } catch (e2) { setErro(msg(e2)); }
          }}>
            <Campo rotulo="Nome" name="nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required />
            <Campo rotulo="E-mail" name="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
            <div className="flex items-end"><Button type="submit" className="w-full">Criar e gerar link</Button></div>
          </form>
          <p className="mt-2 text-xs text-texto/80">Para aparecer em Minha produção e Comissões, cadastre a pessoa também em Comissões, com o perfil (vendas, back office…).</p>
        </Card>
      )}
      {erro && <p className="text-sm text-erro">{erro}</p>}
      {filtro === "equipe" && (
        <p className="text-xs text-texto/80">
          Clique no perfil para trocar (Vendas, Back office, Supervisão, Financeiro, Gestor). O perfil define as abas e a comissão. Em &quot;Abas&quot; você soma ou tira abas só para uma pessoa.
        </p>
      )}
      <Card><TabelaUsuarios us={us} mudou={carregar} mostrarEmpresa={filtro === "parceiros"} catalogo={dados?.catalogoAbas} padrao={dados?.padraoPerfil} pessoas={pessoas} /></Card>
    </div>
  );
}

const PERFIL_NOME: Record<string, string> = { VENDAS: "Vendas", BACK: "Back office", SUPERVISAO: "Supervisão", FINANCEIRO: "Financeiro", GESTOR: "Gestor" };
const PERFIS_TIME: Perfil[] = ["VENDAS", "BACK", "SUPERVISAO", "FINANCEIRO", "GESTOR"];
const chave = (u: UsuarioAcesso) => `${u.id}-${u.organizacaoId ?? 0}`;

function TabelaUsuarios({ us, mudou, mostrarEmpresa, catalogo, padrao, pessoas }: {
  us: UsuarioAcesso[]; mudou: () => void; mostrarEmpresa: boolean;
  catalogo?: { chave: Aba; rotulo: string }[]; padrao?: Record<string, Aba[]>; pessoas?: Pessoa[];
}) {
  const [liberado, setLiberado] = useState<LinkSenha>();
  const [editando, setEditando] = useState<string>();
  const alternar = (k: string) => setEditando(editando === k ? undefined : k);
  const [erro, setErro] = useState("");
  async function fazer(fn: () => Promise<unknown>) { setErro(""); try { await fn(); } catch (e) { setErro(msg(e)); } }
  if (!us.length) return <p className="text-sm text-texto/80">Ninguém aqui ainda.</p>;
  return (
    <div className="space-y-3">
      {liberado && <CaixaLinkSenha l={liberado} titulo="Link de senha gerado" aoFechar={() => setLiberado(undefined)} />}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-texto/80">
            <tr><th className="py-2 font-semibold">Nome</th><th className="font-semibold">E-mail</th>{mostrarEmpresa && <th className="font-semibold">Empresa</th>}<th className="font-semibold">Papel</th><th className="font-semibold">Último acesso</th><th className="font-semibold">Situação</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {us.map((u) => (
              <Fragment key={chave(u)}>
              <tr className={cn(!u.ativo && "opacity-60")}>
                <td className="py-2.5 font-medium text-titulo">{u.nome}</td>
                <td className="break-all">{u.email}</td>
                {mostrarEmpresa && <td>{u.organizacao ?? "-"}</td>}
                <td>{u.equipe ? (
                  pessoas ? (
                    <button onClick={() => alternar(`p${chave(u)}`)} title="Trocar o perfil"
                      className={cn("-ml-1.5 inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-medium hover:bg-gelo", u.perfil ? "text-titulo" : "text-alerta-texto", editando === `p${chave(u)}` && "bg-gelo")}>
                      {u.perfil ? PERFIL_NOME[u.perfil] ?? u.perfil : "sem perfil"} <Pencil className="h-3 w-3 text-marca" />
                    </button>
                  ) : u.perfil ? PERFIL_NOME[u.perfil] ?? u.perfil : <span className="text-alerta-texto">sem perfil</span>
                ) : u.papel === "GESTOR" ? "Gestor" : "Agente"}</td>
                <td>{u.ultimoAcesso ? dataHora(u.ultimoAcesso) : u.aguardandoSenha ? <span className="text-alerta-texto">aguardando senha</span> : "nunca"}</td>
                <td>
                  <button onClick={() => fazer(async () => { await apiAcessos.ativar(u.id, !u.ativo); mudou(); })}
                    className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", u.ativo ? "bg-sucesso-suave text-sucesso-texto" : "bg-erro-suave text-erro")}
                    title={u.ativo ? "Clique para desativar" : "Clique para reativar"}>{u.ativo ? "Ativo" : "Desativado"}</button>
                </td>
                <td className="whitespace-nowrap text-right">
                  {u.equipe && catalogo && (
                    <button onClick={() => alternar(`a${chave(u)}`)}
                      className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-marca hover:bg-gelo", editando === `a${chave(u)}` && "bg-gelo")}>
                      <LayoutGrid className="h-3.5 w-3.5" /> Abas{u.abasPersonalizadas ? "*" : ""}
                    </button>
                  )}
                  {u.equipe && catalogo && (
                    <button onClick={() => alternar(`d${chave(u)}`)} title="Nome completo, CPF, nascimento, celular e documentos"
                      className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-marca hover:bg-gelo", editando === `d${chave(u)}` && "bg-gelo")}>
                      <IdCard className="h-3.5 w-3.5" /> Dados
                    </button>
                  )}
                  <button onClick={() => fazer(async () => setLiberado({ ...(await apiAcessos.novoLink(u.id)), nome: u.nome }))} disabled={!u.ativo}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-marca hover:bg-gelo disabled:opacity-40">
                    <KeyRound className="h-3.5 w-3.5" /> Link de senha
                  </button>
                </td>
              </tr>
              {editando === `a${chave(u)}` && catalogo && (
                <tr><td colSpan={mostrarEmpresa ? 7 : 6} className="bg-bloco p-3">
                  <EditorAbas u={u} catalogo={catalogo} padrao={padrao?.[u.perfil ?? ""]} salvo={() => { setEditando(undefined); mudou(); }} />
                </td></tr>
              )}
              {editando === `d${chave(u)}` && (
                <tr><td colSpan={mostrarEmpresa ? 7 : 6} className="bg-bloco p-3">
                  <EditorDados u={u} />
                </td></tr>
              )}
              {editando === `p${chave(u)}` && pessoas && (
                <tr><td colSpan={mostrarEmpresa ? 7 : 6} className="bg-bloco p-3">
                  <EditorPerfil u={u} pessoas={pessoas} catalogo={catalogo} padrao={padrao} salvo={() => { setEditando(undefined); mudou(); }} />
                </td></tr>
              )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {erro && <p className="text-sm text-erro">{erro}</p>}
    </div>
  );
}

function EditorAbas({ u, catalogo, padrao, salvo }: { u: UsuarioAcesso; catalogo: { chave: Aba; rotulo: string }[]; padrao?: Aba[]; salvo: () => void }) {
  const [sel, setSel] = useState<Set<Aba>>(new Set(u.abas ?? []));
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function gravar(abas: Aba[] | null) {
    setErro(""); setOcupado(true);
    try { await apiAcessos.mudarAbas(u.id, abas); salvo(); } catch (e) { setErro(msg(e)); } finally { setOcupado(false); }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-titulo">
        Abas de <b>{u.nome.split(" ")[0]}</b>. Padrão do perfil {u.perfil ? PERFIL_NOME[u.perfil] ?? u.perfil : "(sem perfil)"}:{" "}
        {(padrao ?? ["mesa", "minha_producao"]).map((a) => catalogo.find((c) => c.chave === a)?.rotulo ?? a).join(", ")}.
      </p>
      <div className="flex flex-wrap gap-2">
        {catalogo.map((c) => (
          <label key={c.chave} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", sel.has(c.chave) ? "border-marca bg-white text-marca" : "border-borda bg-white")}>
            <input type="checkbox" checked={sel.has(c.chave)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(c.chave); else n.delete(c.chave); setSel(n); }} />
            {c.rotulo}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className="h-10 text-sm" carregando={ocupado} onClick={() => gravar(catalogo.map((c) => c.chave).filter((a) => sel.has(a)))}>Salvar para esta pessoa</Button>
        {u.abasPersonalizadas && <Button variante="secundario" className="h-10 text-sm" disabled={ocupado} onClick={() => gravar(null)}>Voltar ao padrão do perfil</Button>}
      </div>
      {erro && <p className="text-sm text-erro">{erro}</p>}
    </div>
  );
}

/** 21/12: perfil direto em Acessos. Grava a pessoa de Comissões (nome no Panorama + perfil) ligada a este usuário.
 *  O nome no Panorama pode ser trocado: sugere os nomes do ciclo atual ainda sem cadastro e as pessoas sem usuário. */
function EditorPerfil({ u, pessoas, catalogo, padrao, salvo }: {
  u: UsuarioAcesso; pessoas: Pessoa[]; catalogo?: { chave: Aba; rotulo: string }[]; padrao?: Record<string, Aba[]>; salvo: () => void;
}) {
  const minha = pessoas.find((p) => p.usuario_id === u.id && p.ativo);
  const [perfil, setPerfil] = useState<Perfil>((minha?.perfil ?? (u.perfil as Perfil | undefined)) || "VENDAS");
  const [nome, setNome] = useState(minha?.nome_panorama ?? "");
  const [doCiclo, setDoCiclo] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    apiComissoes.ciclo(refDe()).then((c) => setDoCiclo(c.pessoas.filter((p) => !p.cadastrada).map((p) => p.pessoa))).catch(() => setDoCiclo([]));
  }, []);
  const livres = pessoas.filter((p) => !p.usuario_id && p.ativo).map((p) => p.nome_panorama);
  const sugestoes = [...new Set([...doCiclo, ...livres])].sort();
  const abasDoPerfil = (padrao?.[perfil] ?? []).map((a) => catalogo?.find((c) => c.chave === a)?.rotulo ?? a).join(", ");
  const novoNome = nome.trim().toUpperCase();
  async function gravar() {
    if (!novoNome) { setErro("Informe o nome da pessoa no Panorama (como aparece nos contratos)."); return; }
    setErro(""); setOcupado(true);
    try {
      // trocou o nome: o cadastro antigo fica sem usuário (não some da comissão), o novo passa a ser desta pessoa
      if (minha && minha.nome_panorama !== novoNome) {
        await apiComissoes.salvarPessoa({ nome_panorama: minha.nome_panorama, perfil: minha.perfil, usuario_id: null, ativo: !!minha.ativo });
      }
      const existente = pessoas.find((p) => p.nome_panorama === novoNome);
      await apiComissoes.salvarPessoa({ nome_panorama: existente?.nome_panorama ?? novoNome, perfil, usuario_id: u.id, ativo: true });
      salvo();
    } catch (e) { setErro(msg(e)); } finally { setOcupado(false); }
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="text-titulo">Perfil de <b>{u.nome.split(" ")[0]}</b>. Cada pessoa tem um perfil, que define as abas e a regra de comissão.</p>
      <div className="flex flex-wrap gap-2">
        {PERFIS_TIME.map((p) => (
          <label key={p} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2", perfil === p ? "border-marca bg-white text-marca" : "border-borda bg-white")}>
            <input type="radio" name={`perfil-${u.id}`} checked={perfil === p} onChange={() => setPerfil(p)} />
            {p === "BACK" ? "Back office (operação)" : PERFIL_NOME[p]}
          </label>
        ))}
      </div>
      {abasDoPerfil && <p className="text-xs text-texto/80">Abas de {PERFIL_NOME[perfil]}: {abasDoPerfil}.{u.abasPersonalizadas ? " Esta pessoa tem abas personalizadas, que continuam valendo até você voltar ao padrão em Abas." : ""}</p>}
      <label className="grid max-w-md gap-1">
        <span className="text-xs font-semibold text-titulo">Nome no Panorama (como aparece nos contratos, para a comissão)</span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} list={`panorama-${u.id}`} autoComplete="off"
          className="h-10 rounded-lg border border-borda bg-white px-3" placeholder="Digite ou escolha da lista" />
        <datalist id={`panorama-${u.id}`}>{sugestoes.map((n) => <option key={n} value={n} />)}</datalist>
        <span className="text-xs text-texto/80">
          {sugestoes.length ? `Sugestões: nomes do ciclo atual ainda sem cadastro e pessoas sem usuário (${sugestoes.length}).` : "Sem sugestões no ciclo atual: digite o nome como está no Panorama."}
          {minha && minha.nome_panorama !== novoNome && novoNome ? ` "${minha.nome_panorama}" fica sem usuário em Comissões.` : ""}
        </span>
      </label>
      <Button className="h-10 text-sm" carregando={ocupado} onClick={gravar}>Salvar perfil</Button>
      {erro && <p className="text-erro">{erro}</p>}
    </div>
  );
}

/** 21/12: dados básicos de quem é do time. Só gestão (Acessos + Financeiro) vê; o motor recusa os demais. */
function EditorDados({ u }: { u: UsuarioAcesso }) {
  const [d, setD] = useState<DadosTime>();
  const [f, setF] = useState({ nomeCompleto: "", cpf: "", nascimento: "", celular: "" });
  const [tipo, setTipo] = useState<TipoDocTime>("RG_CNH");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const aplicar = (x: DadosTime) => {
    setD(x);
    setF({ nomeCompleto: x.nomeCompleto || u.nome, cpf: x.cpf ? mascaraCpf(x.cpf) : "", nascimento: x.nascimento, celular: x.celular ? mascaraCelular(x.celular) : "" });
  };
  useEffect(() => { apiAcessos.dadosTime(u.id).then(aplicar).catch((e) => setErro(msg(e))); }, [u.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function fazer(fn: () => Promise<DadosTime>, ok = "") {
    setErro(""); setAviso(""); setOcupado(true);
    try { aplicar(await fn()); setAviso(ok); } catch (e) { setErro(msg(e)); } finally { setOcupado(false); }
  }
  async function anexar(arq?: File) {
    if (!arq) return;
    if (arq.size > 8 * 1024 * 1024) { setErro("Cada arquivo pode ter até 8 MB."); return; }
    const base64 = await new Promise<string>((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => falha(new Error("x")); r.readAsDataURL(arq); });
    await fazer(() => apiAcessos.anexarDocTime(u.id, { tipo, nome: arq.name, mime: arq.type || "application/octet-stream", base64 }), "Documento anexado.");
  }
  if (!d) return <p className="text-sm">{erro || "Carregando…"}</p>;
  return (
    <div className="space-y-4 text-sm">
      <p className="text-titulo">Dados de <b>{u.nome.split(" ")[0]}</b>. Só a gestão vê estas informações.</p>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); fazer(() => apiAcessos.gravarDadosTime(u.id, f), "Dados salvos."); }}>
        <div className="sm:col-span-2"><Campo rotulo="Nome completo" name="nomeCompleto" value={f.nomeCompleto} onChange={(e) => setF({ ...f, nomeCompleto: e.target.value })} /></div>
        <Campo rotulo="CPF" name="cpf" inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: mascaraCpf(e.target.value) })} placeholder="000.000.000-00" />
        <Campo rotulo="Data de nascimento" name="nascimento" type="date" value={f.nascimento} onChange={(e) => setF({ ...f, nascimento: e.target.value })} />
        <Campo rotulo="Celular" name="celular" inputMode="tel" value={f.celular} onChange={(e) => setF({ ...f, celular: mascaraCelular(e.target.value) })} placeholder="(41) 99999-9999" />
        <div className="flex items-end"><Button type="submit" className="h-11 w-full text-sm" carregando={ocupado}>Salvar dados</Button></div>
      </form>
      {d.atualizadoPor && <p className="text-xs text-texto/80">Atualizado por {d.atualizadoPor}{d.atualizadoEm ? ` em ${dataHora(d.atualizadoEm)}` : ""}.</p>}
      <div className="space-y-2">
        <p className="font-semibold text-titulo">Documentos</p>
        {d.documentos.length === 0 && <p className="text-xs text-texto/80">Nenhum documento ainda.</p>}
        <ul className="space-y-1.5">
          {d.documentos.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-borda bg-white px-3 py-2">
              <FileText className="h-4 w-4 text-marca" />
              <a href={urlDocTime(u.id, x.id)} target="_blank" rel="noopener noreferrer" className="font-medium text-marca hover:underline">{x.rotulo}</a>
              <span className="text-xs text-texto/80">{x.nome} · {Math.max(1, Math.round(x.tamanho / 1024))} KB · {dataHora(x.criadoEm)}</span>
              <button type="button" disabled={ocupado} onClick={() => fazer(() => apiAcessos.excluirDocTime(u.id, x.id), "Documento excluído.")}
                className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-erro hover:bg-erro-suave disabled:opacity-40">
                <Trash2 className="h-3.5 w-3.5" /> Excluir
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocTime)} aria-label="Tipo do documento" className="h-10 rounded-lg border border-borda bg-white px-2">
            {DOCS_TIME.map((t) => <option key={t.tipo} value={t.tipo}>{t.rotulo}</option>)}
          </select>
          <label className={cn("inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-marca bg-white px-3 font-semibold text-marca hover:bg-gelo", ocupado && "pointer-events-none opacity-50")}>
            <Plus className="h-4 w-4" /> Anexar arquivo
            <input type="file" className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif"
              onChange={(e) => { anexar(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <span className="text-xs text-texto/80">PDF ou foto, até 8 MB.</span>
        </div>
      </div>
      {aviso && <p className="text-sucesso-texto">{aviso}</p>}
      {erro && <p className="text-erro">{erro}</p>}
    </div>
  );
}
