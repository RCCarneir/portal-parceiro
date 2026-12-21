"use client";
import { useEffect, useState } from "react";
import { ComoFazer } from "@/components/como-fazer";
import { ArrowRightLeft, CheckCircle2, Loader2 } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { LinkFluxo } from "@/lib/fluxo";
import { EnvioDocumento } from "@/components/envio-documento";
import { BeneficiosAnalisados } from "@/components/sem-emprestimo-novo";
import { Numero, PassosDepoisDoPedido } from "@/components/passos-depois";
import { Button, estilosBotao } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { celularValido, mascaraCelular, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";
import { useDocumentos } from "@/lib/use-documentos";

function Etapa({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-3 text-base font-bold text-titulo"><Numero n={n} className="h-8 w-8 text-sm" /> {titulo}</h2>
      {children}
    </section>
  );
}

/** Sem empréstimo novo: o parceiro manda o extrato e a mesa analisa portabilidade e refinanciamento. */
export default function PedirAnalise() {
  const [sim, setSim] = useState<Simulacao>();
  const [celular, setCelular] = useState("");
  const [obs, setObs] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [protocolo, setProtocolo] = useState<string>();
  const alvo = sim ? { simulacaoId: sim.id } : undefined;
  const { status, recarregar } = useDocumentos(alvo);

  useEffect(() => {
    const s = sessionStorage.getItem("portal:simulacao");
    if (s) {
      const x: Simulacao = JSON.parse(s);
      setSim(x);
      if (x.celular) setCelular(mascaraCelular(x.celular));
    }
  }, []);

  if (!sim) {
    return (
      <>
        <Cabecalho titulo="Análise pelo extrato" voltar="/parceiro/simular" />
        <main className="mx-auto max-w-lg px-4 py-10 text-center">
          <p className="mb-4">Faça uma simulação antes de pedir a análise.</p>
          <LinkFluxo href="/parceiro/simular" className={estilosBotao("acao")}>Ir para Simular</LinkFluxo>
        </main>
      </>
    );
  }

  if (protocolo) {
    return (
      <>
        <Cabecalho titulo="Análise pelo extrato" />
        <main className="mx-auto max-w-lg space-y-5 px-4 py-10 text-center md:max-w-5xl md:px-8">
          <div className="mx-auto max-w-lg space-y-5">
          <CheckCircle2 className="mx-auto h-16 w-16 text-sucesso" />
          <div>
            <h1 className="text-2xl font-bold text-titulo">Pedido de análise enviado</h1>
            <p className="mt-1">Número do pedido</p>
            <p className="text-xl font-bold tracking-wide text-marca">{protocolo}</p>
          </div>
          <p className="text-sm">A mesa analisa portabilidade e refinanciamento com o extrato e o pedido avança em Pedidos.</p>
          <div className="grid gap-3">
            <LinkFluxo href="/parceiro/pedidos" className={estilosBotao("acao")}>Acompanhar pedido</LinkFluxo>
            <LinkFluxo href="/parceiro/simular" className={estilosBotao("secundario")}>Nova simulação</LinkFluxo>
          </div>
          </div>
          <div className="pt-4 text-left"><PassosDepoisDoPedido variante="grade" titulo="Os próximos passos" /></div>
        </main>
      </>
    );
  }

  const docs = status?.docs ?? {};
  const conf = status?.confirmacao;
  const extrato = docs.EXTRATO?.estado;
  const pronto = (extrato === "LIDO" || extrato === "RECEBIDO") && conf?.estado !== "PROCESSANDO";
  const an = sim.analise;

  async function enviar() {
    setEnviando(true);
    setFalha("");
    try {
      const r = await api.pedirAnalise({ simulacaoId: sim!.id, celular: soDigitos(celular), nome: status?.cadastro?.nome ?? undefined, observacao: obs || undefined });
      sessionStorage.removeItem("portal:simulacao");
      setProtocolo(r.protocolo);
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível enviar agora.");
    } finally {
      setEnviando(false);
    }
  }

  // 21/12: desktop em duas colunas (pedido à esquerda, o que acontece depois à direita); etapas numeradas como na LP
  return (
    <>
      <Cabecalho titulo="Análise pelo extrato" voltar="/parceiro/simular" />
      <main className="mx-auto max-w-lg px-4 py-4 md:max-w-5xl md:px-8 md:py-8">
        <div className="mb-5 overflow-hidden rounded-2xl gradiente-tecnologico p-5 text-white md:mb-8 md:flex md:items-center md:justify-between md:gap-6 md:p-7">
          <div className="flex items-start gap-4">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 md:flex"><ArrowRightLeft className="h-6 w-6" /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-white/75">Portabilidade e refinanciamento</p>
              <p className="mt-1 text-xl font-bold md:text-2xl">CPF {mascaraCpf(sim.cpf)}</p>
              <p className="mt-1 text-sm text-white/85">Sem empréstimo novo na consulta: a mesa analisa os contratos do cliente pelo extrato.</p>
            </div>
          </div>
          {an?.trocoPortabilidade ? (
            <div className="mt-4 rounded-xl bg-white/12 px-4 py-3 md:mt-0 md:min-w-56 md:text-right">
              <p className="text-xs text-white/75">Troco estimado na consulta</p>
              <p className="text-2xl font-bold tabular-nums">até {moeda(an.trocoPortabilidade)}</p>
              {an.bancoPortabilidade && <p className="text-xs text-white/75">{an.bancoPortabilidade}</p>}
            </div>
          ) : null}
        </div>

        <div className="md:grid md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-8">
          <div className="space-y-6">
            <BeneficiosAnalisados analise={an} />

            <Etapa n={1} titulo="Envie o extrato do INSS">
              {alvo && (
                <EnvioDocumento alvo={alvo} tipo="EXTRATO" titulo="Extrato do INSS" rotuloBotao="Enviar extrato" situacao={docs.EXTRATO} onEnviado={recarregar}
                  ajuda={<>Envie o <strong>Histórico de Empréstimo Consignado</strong> emitido <strong>hoje</strong> no Meu INSS (PDF).
                    É com ele que a mesa vê os contratos, saldos e taxas para a portabilidade e o refin.</>} />
              )}
              <ComoFazer tema="extrato" />
              {extrato && extrato !== "RECUSADO" && extrato !== "LENDO" && conf && (
                conf.estado === "PROCESSANDO" ? (
                  <Card className="flex items-center gap-3 text-sm"><Loader2 className="h-5 w-5 animate-spin text-marca" /> Refazendo a análise com o extrato...</Card>
                ) : conf.estado === "CONFIRMADA" && conf.oferta ? (
                  <Card className="space-y-1 border-sucesso/30 bg-sucesso-suave text-sm">
                    <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-sucesso" /> Com o extrato, há empréstimo novo</CardTitle>
                    <p>{moeda(conf.oferta.valorLiberado)} em {conf.oferta.prazo}x de {moeda(conf.oferta.parcela)}{conf.oferta.banco ? ` · ${conf.oferta.banco}` : ""}. Envie para a mesa: ela fecha o melhor caminho com o cliente.</p>
                  </Card>
                ) : (
                  <p className="flex gap-2 rounded-xl bg-gelo p-3 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marca" />
                    {conf.portabilidade ? "Com o extrato, o motor confirma o caminho de portabilidade. A mesa calcula o troco e o refin."
                      : "Extrato recebido. A mesa analisa os contratos para portabilidade e refinanciamento."}
                  </p>
                )
              )}
            </Etapa>

            <Etapa n={2} titulo="Contato do cliente">
              <Card className="space-y-4">
                <Campo rotulo="Celular do cliente" name="celular" type="tel" inputMode="tel" placeholder="(27) 99999-9999"
                  value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))} ajuda="Para a mesa falar com o cliente e enviar a assinatura." />
                <div className="space-y-1.5">
                  <label htmlFor="obs" className="block text-sm font-medium text-titulo">Observação (opcional)</label>
                  <textarea id="obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: cliente quer reduzir a parcela"
                    className="w-full rounded-xl border border-borda p-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
                </div>
              </Card>
            </Etapa>

            <Etapa n={3} titulo="Envie para a mesa">
              {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
              <Button className="w-full" disabled={!pronto || !celularValido(celular)} carregando={enviando} onClick={enviar}>Enviar para análise da mesa</Button>
              {!pronto && <p className="text-center text-xs text-texto/80">Envie o extrato para liberar o pedido de análise.</p>}
            </Etapa>
          </div>

          <aside className="mt-8 md:sticky md:top-20 md:mt-0">
            <Card className="md:p-5"><PassosDepoisDoPedido /></Card>
          </aside>
        </div>
      </main>
    </>
  );
}
