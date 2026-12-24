"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileUp, Paperclip, ScrollText, ShieldCheck, UserRound, X } from "lucide-react";
import { MolduraPublica } from "@/components/moldura-publica";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/input";
import { apiAcessos, DOCS_PARCEIRO, lerArquivo, type DocEnvio, type TipoDocParceiro } from "@/lib/acessos";
import { celularValido, cnpjValido, cpfValido, mascaraCelular, mascaraCnpj, mascaraCpf, soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";

const PASSOS = ["Seus dados", "Termo", "Documentos", "Revisão"];
const MAX = 8 * 1024 * 1024;
const ACEITOS = "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif";

type Dados = { nome: string; cpf: string; nascimento: string; nomeMae: string; email: string; celular: string;
  cnpj: string; razaoSocial: string; nomeFantasia: string; cidadeUf: string };
const VAZIO: Dados = { nome: "", cpf: "", nascimento: "", nomeMae: "", email: "", celular: "", cnpj: "", razaoSocial: "", nomeFantasia: "", cidadeUf: "" };

/** Autocadastro público do parceiro (16/12), no modelo da V8: dados → termo → documentos → revisão. */
export default function CadastroParceiro() {
  const [passo, setPasso] = useState(0);
  const [d, setD] = useState<Dados>(VAZIO);
  const [erros, setErros] = useState<Partial<Record<keyof Dados, string>>>({});
  const [termo, setTermo] = useState<{ versao: string; texto: string }>();
  const [leuTermo, setLeuTermo] = useState(false);
  const [aceite, setAceite] = useState(false);
  const [docs, setDocs] = useState<Partial<Record<TipoDocParceiro, DocEnvio>>>({});
  const [erroDoc, setErroDoc] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [protocolo, setProtocolo] = useState("");
  const isca = useRef<HTMLInputElement>(null);

  useEffect(() => { apiAcessos.termo().then(setTermo).catch(() => setErro("Não foi possível carregar o termo. Atualize a página.")); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [passo]);

  const campo = (k: keyof Dados, mascara?: (s: string) => string) => ({
    name: k, value: d[k], erro: erros[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setD({ ...d, [k]: mascara ? mascara(e.target.value) : e.target.value }); setErros({ ...erros, [k]: undefined }); },
  });

  function validarDados() {
    const e: Partial<Record<keyof Dados, string>> = {};
    if (d.nome.trim().split(/\s+/).length < 2) e.nome = "Informe o nome completo.";
    if (!cpfValido(d.cpf)) e.cpf = "Confira o CPF.";
    if (!d.nascimento) e.nascimento = "Informe a data de nascimento.";
    if (d.nomeMae.trim().length < 3) e.nomeMae = "Informe o nome da mãe.";
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.email.trim())) e.email = "Confira o e-mail.";
    if (!celularValido(d.celular)) e.celular = "Informe o celular com DDD.";
    if (!cnpjValido(d.cnpj)) e.cnpj = "Confira o CNPJ.";
    if (d.razaoSocial.trim().length < 3) e.razaoSocial = "Razão social é obrigatória.";
    if (d.nomeFantasia.trim().length < 2) e.nomeFantasia = "Nome fantasia é obrigatório.";
    setErros(e);
    return Object.keys(e).length === 0;
  }

  async function escolher(tipo: TipoDocParceiro, f?: File) {
    setErroDoc("");
    if (!f) return;
    if (f.size > MAX) { setErroDoc("Cada arquivo pode ter até 8 MB."); return; }
    if (!ACEITOS.split(",").includes(f.type)) { setErroDoc("Envie PDF ou foto (JPG, PNG)."); return; }
    const doc = await lerArquivo(tipo, f);
    setDocs((x) => ({ ...x, [tipo]: doc }));
  }

  async function enviar() {
    if (!termo) return;
    setErro(""); setEnviando(true);
    try {
      const r = await apiAcessos.cadastrar({
        ...d, cpf: soDigitos(d.cpf), cnpj: soDigitos(d.cnpj), celular: soDigitos(d.celular), email: d.email.trim().toLowerCase(),
        termoVersao: termo.versao, aceite, documentos: Object.values(docs).filter(Boolean) as DocEnvio[], site: isca.current?.value ?? "",
      });
      setProtocolo(r.protocolo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setEnviando(false);
    }
  }

  const faltaDoc = DOCS_PARCEIRO.some((x) => x.obrigatorio && !docs[x.tipo]);

  if (protocolo) {
    return (
      <Moldura>
        <div className="space-y-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-sucesso" />
          <h1 className="text-2xl font-bold text-titulo">Cadastro enviado!</h1>
          <p>Tudo certo por aqui. Agora o nosso time confere os seus dados e documentos e manda o contrato de parceria para você assinar.</p>
          <p>Depois da assinatura, você recebe pelo WhatsApp o link para criar a sua senha.</p>
          <p className="rounded-xl bg-gelo px-4 py-3 text-sm text-titulo">Protocolo <b>{protocolo}</b></p>
        </div>
      </Moldura>
    );
  }

  return (
    <Moldura>
      <ol className="mb-6 flex gap-2" aria-label="Etapas do cadastro">
        {PASSOS.map((p, i) => (
          <li key={p} className="flex-1">
            <span className={cn("block h-1.5 rounded-full", i <= passo ? "bg-marca" : "bg-borda")} />
            <span className={cn("mt-1 block text-[11px] font-semibold", i === passo ? "text-marca" : "text-texto/70")}>{p}</span>
          </li>
        ))}
      </ol>

      {passo === 0 && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (validarDados()) setPasso(1); }} noValidate>
          <h2 className="text-lg font-bold text-titulo">Dados do responsável</h2>
          <Campo rotulo="Nome completo" autoComplete="name" {...campo("nome")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="CPF" inputMode="numeric" {...campo("cpf", mascaraCpf)} />
            <Campo rotulo="Data de nascimento" type="date" {...campo("nascimento")} />
          </div>
          <Campo rotulo="Nome da mãe" {...campo("nomeMae")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="E-mail" type="email" inputMode="email" autoComplete="email" {...campo("email")} />
            <Campo rotulo="Celular (WhatsApp)" inputMode="tel" autoComplete="tel" {...campo("celular", mascaraCelular)} />
          </div>
          <h2 className="pt-2 text-lg font-bold text-titulo">Dados da empresa</h2>
          <Campo rotulo="Nome fantasia" {...campo("nomeFantasia")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="CNPJ" inputMode="numeric" {...campo("cnpj", mascaraCnpj)} />
            <Campo rotulo="Cidade/UF" placeholder="Curitiba/PR" {...campo("cidadeUf")} />
          </div>
          <Campo rotulo="Razão social" {...campo("razaoSocial")} />
          {/* armadilha para robô: escondida de pessoas */}
          <input ref={isca} name="site" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <Button type="submit" className="w-full">Continuar</Button>
        </form>
      )}

      {passo === 1 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-titulo">Termo de parceria e responsabilidade</h2>
          <div tabIndex={0} onScroll={(e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight >= t.scrollHeight - 24) setLeuTermo(true); }}
            className="max-h-[50vh] overflow-y-auto whitespace-pre-line rounded-xl border border-borda bg-white p-4 text-sm leading-relaxed text-titulo">
            {termo?.texto ?? "Carregando…"}
          </div>
          {!leuTermo && <p className="text-xs text-texto/80">Role o termo até o fim para poder aceitar.</p>}
          <label className={cn("flex items-start gap-3 rounded-xl border border-borda bg-white p-3", !leuTermo && "opacity-50")}>
            <input type="checkbox" className="mt-1 h-5 w-5" disabled={!leuTermo} checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <span className="text-sm text-titulo">Li e aceito o termo de parceria e responsabilidade.</span>
          </label>
          <div className="flex gap-3">
            <Button variante="secundario" className="flex-1" onClick={() => setPasso(0)}>Voltar</Button>
            <Button className="flex-1" disabled={!aceite} onClick={() => setPasso(2)}>Continuar</Button>
          </div>
        </div>
      )}

      {passo === 2 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-titulo">Envie os documentos</h2>
          <p className="text-sm">PDF ou foto, até 8 MB cada.</p>
          {DOCS_PARCEIRO.map((x) => {
            const doc = docs[x.tipo];
            return (
              <div key={x.tipo} className="rounded-xl border border-borda bg-white p-3">
                <p className="text-sm font-semibold text-titulo">{x.rotulo}{x.obrigatorio ? " *" : " (opcional)"}</p>
                <p className="text-xs text-texto/80">{x.ajuda}</p>
                {doc ? (
                  <div className="mt-2 flex items-center gap-2 rounded-lg bg-gelo px-3 py-2 text-sm text-marca">
                    <Paperclip className="h-4 w-4 shrink-0" /> <span className="truncate">{doc.nome}</span>
                    <button type="button" aria-label={`Tirar ${x.rotulo}`} className="ml-auto text-erro"
                      onClick={() => setDocs((o) => { const n = { ...o }; delete n[x.tipo]; return n; })}><X className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <label className="mt-2 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-marca/50 text-sm font-semibold text-marca hover:bg-gelo">
                    <FileUp className="h-4 w-4" /> Enviar arquivo
                    <input type="file" accept={ACEITOS} className="sr-only" onChange={(e) => { escolher(x.tipo, e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                )}
              </div>
            );
          })}
          {erroDoc && <p className="text-sm text-erro">{erroDoc}</p>}
          <div className="flex gap-3">
            <Button variante="secundario" className="flex-1" onClick={() => setPasso(1)}>Voltar</Button>
            <Button className="flex-1" disabled={faltaDoc} onClick={() => setPasso(3)}>Continuar</Button>
          </div>
        </div>
      )}

      {passo === 3 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-titulo">Confira antes de enviar</h2>
          <Bloco titulo="Responsável" linhas={[["Nome", d.nome], ["CPF", d.cpf], ["Nascimento", d.nascimento.split("-").reverse().join("/")], ["Nome da mãe", d.nomeMae]]} />
          <Bloco titulo="Contato" linhas={[["E-mail", d.email], ["Celular", d.celular]]} />
          <Bloco titulo="Empresa" linhas={[["Nome fantasia", d.nomeFantasia], ["CNPJ", d.cnpj], ["Razão social", d.razaoSocial], ["Cidade/UF", d.cidadeUf || "-"]]} />
          <Bloco titulo="Documentos" linhas={DOCS_PARCEIRO.filter((x) => docs[x.tipo]).map((x) => [x.rotulo, docs[x.tipo]!.nome])} />
          <p className="text-xs text-texto/80">Termo aceito (versão {termo?.versao}). Data, hora e IP ficam registrados.</p>
          {erro && <p className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{erro}</p>}
          <div className="flex gap-3">
            <Button variante="secundario" className="flex-1" onClick={() => setPasso(2)} disabled={enviando}>Voltar</Button>
            <Button className="flex-1" onClick={enviar} carregando={enviando}>Enviar cadastro</Button>
          </div>
        </div>
      )}
    </Moldura>
  );
}

function Bloco({ titulo, linhas }: { titulo: string; linhas: string[][] }) {
  return (
    <div className="rounded-xl border border-borda bg-white p-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-texto/80">{titulo}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {linhas.map(([k, v]) => (<Fragment key={k}><dt className="text-texto/80">{k}</dt><dd className="break-words font-medium text-titulo">{v}</dd></Fragment>))}
      </dl>
    </div>
  );
}

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <MolduraPublica
      area="Seja parceiro"
      largura="larga"
      titulo="Complete o seu cadastro"
      texto="Preencha os dados, aceite o termo e envie os documentos. O nosso time confere tudo, manda o contrato para assinatura e libera o seu acesso."
      itens={[
        { icone: UserRound, titulo: "1. Seus dados e os da empresa", texto: "CPF, contato, CNPJ, razão social e nome fantasia." },
        { icone: ScrollText, titulo: "2. Termo de parceria", texto: "Leia e aceite as condições da parceria." },
        { icone: FileUp, titulo: "3. Documentos", texto: "Cartão CNPJ, contrato social e RG ou CNH, em PDF ou foto." },
        { icone: ShieldCheck, titulo: "4. Análise e contrato", texto: "Conferimos, enviamos o contrato para assinar e liberamos o acesso." },
      ]}
      rodape={<p className="mt-6 text-center text-sm">Já tem acesso? <Link href="/entrar/" className="font-semibold text-marca hover:underline">Entrar</Link></p>}
    >
      {children}
    </MolduraPublica>
  );
}
