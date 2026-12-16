"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/input";
import { apiAcessos } from "@/lib/acessos";

/** Link de uso único (3 dias) para criar ou trocar a senha. Gerado pelo time ou pelo gestor do parceiro. */
export default function CriarSenha() {
  return <Suspense fallback={<div className="min-h-dvh" />}><Conteudo /></Suspense>;
}

function Conteudo() {
  const t = useSearchParams()?.get("t") ?? "";
  const [info, setInfo] = useState<{ nome: string; email: string; finalidade: string } | null>();
  const [senha, setSenha] = useState("");
  const [conf, setConf] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    if (!t) { setInfo(null); return; }
    apiAcessos.verLink(t).then(setInfo).catch(() => setInfo(null));
  }, [t]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) { setErro("Use 8 caracteres ou mais, com letras e números."); return; }
    if (senha !== conf) { setErro("As duas senhas não são iguais."); return; }
    setEnviando(true);
    try {
      await apiAcessos.definirSenha(t, senha);
      setPronto(true);
    } catch (e2) {
      setErro(e2 instanceof Error ? e2.message : "Não foi possível salvar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="gradiente-tecnologico px-6 pb-16 pt-14">
        <div className="mx-auto max-w-sm"><Marca claro /></div>
      </div>
      <div className="mx-auto -mt-8 w-full max-w-sm flex-1 px-4">
        <div className="space-y-4 rounded-2xl border border-borda bg-white p-5 shadow-sm">
          {info === undefined ? (
            <p aria-busy="true">Conferindo o link…</p>
          ) : info === null ? (
            <>
              <h1 className="text-xl font-bold text-titulo">Link inválido ou vencido</h1>
              <p>Este link já foi usado ou passou de 3 dias. Peça um novo a quem te cadastrou.</p>
              <Link href="/entrar/" className="block text-center text-sm font-semibold text-marca hover:underline">Ir para o login</Link>
            </>
          ) : pronto ? (
            <div className="space-y-3 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-sucesso" />
              <h1 className="text-xl font-bold text-titulo">Senha criada!</h1>
              <p>Entre com o e-mail <b>{info.email}</b> e a senha que você acabou de criar.</p>
              <Link href="/entrar/" className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-acao font-bold text-white">Entrar</Link>
            </div>
          ) : (
            <form onSubmit={enviar} className="space-y-4">
              <h1 className="text-xl font-bold text-titulo">{info.finalidade === "REDEFINIR" ? "Nova senha" : `Olá, ${info.nome}! Crie a sua senha`}</h1>
              <p className="text-sm">Seu login é <b>{info.email}</b>.</p>
              <Campo rotulo="Senha" name="senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)}
                ajuda="8 caracteres ou mais, com letras e números." />
              <Campo rotulo="Repita a senha" name="conf" type="password" autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)}
                erro={erro || undefined} />
              <Button type="submit" className="w-full" carregando={enviando}>Salvar senha</Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
