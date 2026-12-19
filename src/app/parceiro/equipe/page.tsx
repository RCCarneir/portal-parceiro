"use client";
import { useCallback, useEffect, useState } from "react";
import { KeyRound, UserPlus } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { CaixaLinkSenha } from "@/components/caixa-link-senha";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { apiAcessos, type LinkSenha, type MembroEquipe } from "@/lib/acessos";
import { dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir.");

/** Minha equipe (16/12): o GESTOR do parceiro inclui e tira os próprios agentes. Cada um tem o seu login. */
export default function MinhaEquipe() {
  const [lista, setLista] = useState<MembroEquipe[]>();
  const [f, setF] = useState({ nome: "", email: "" });
  const [aberto, setAberto] = useState(false);
  const [liberado, setLiberado] = useState<LinkSenha>();
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const carregar = useCallback(() => { apiAcessos.minhaEquipe().then(setLista).catch((e) => setErro(msg(e))); }, []);
  useEffect(() => { carregar(); }, [carregar]);
  async function fazer(fn: () => Promise<unknown>) { setErro(""); try { await fn(); carregar(); } catch (e) { setErro(msg(e)); } }

  return (
    <>
      <Cabecalho />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-6 md:max-w-3xl md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-titulo">Minha equipe</h1>
          <Button className="h-11 text-base" onClick={() => setAberto(!aberto)}><UserPlus className="h-5 w-5" /> Incluir pessoa</Button>
        </div>
        <p className="text-sm">Cada pessoa tem o próprio login. Quando alguém sair da equipe, desative o acesso na hora.</p>
        {liberado && <CaixaLinkSenha l={liberado} titulo="Link pronto" aoFechar={() => setLiberado(undefined)} />}
        {aberto && (
          <Card>
            <form className="space-y-3" onSubmit={async (e) => {
              e.preventDefault(); setOcupado(true);
              await fazer(async () => { setLiberado(await apiAcessos.convidar(f.nome, f.email)); setAberto(false); setF({ nome: "", email: "" }); });
              setOcupado(false);
            }}>
              <Campo rotulo="Nome completo" name="nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required />
              <Campo rotulo="E-mail" name="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
              <Button type="submit" className="w-full" carregando={ocupado}>Gerar link de acesso</Button>
            </form>
          </Card>
        )}
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="space-y-2">
          {lista?.map((m) => (
            <Card key={m.id} className={cn("flex flex-wrap items-center gap-3", !m.ativo && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-titulo">{m.nome}{m.eu ? " (você)" : ""}</p>
                <p className="truncate text-sm">{m.email} · {m.papel === "GESTOR" ? "Gestor" : "Agente"}</p>
                <p className="text-xs text-texto/70">{m.ultimoAcesso ? `Último acesso ${dataHora(m.ultimoAcesso)}` : "Ainda não entrou"}</p>
              </div>
              {!m.eu && (
                <div className="flex gap-2">
                  <button disabled={!m.ativo} onClick={() => fazer(async () => setLiberado({ ...(await apiAcessos.linkAgente(m.id)), nome: m.nome }))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-marca hover:bg-gelo disabled:opacity-40">
                    <KeyRound className="h-3.5 w-3.5" /> Nova senha
                  </button>
                  <button onClick={() => fazer(() => apiAcessos.ativarAgente(m.id, !m.ativo))}
                    className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", m.ativo ? "bg-sucesso-suave text-sucesso-texto" : "bg-erro-suave text-erro")}>
                    {m.ativo ? "Ativo" : "Desativado"}
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      </main>
    </>
  );
}
