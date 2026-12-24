"use client";
import { useEffect, useState } from "react";
import { ComoFazer } from "@/components/como-fazer";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { LinkFluxo } from "@/lib/fluxo";
import { EnvioDocumento } from "@/components/envio-documento";
import { BeneficiosAnalisados } from "@/components/sem-emprestimo-novo";
import { Button, estilosBotao } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";
import { celularValido, mascaraCelular, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import type { Simulacao } from "@/lib/tipos";
import { useDocumentos } from "@/lib/use-documentos";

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
        <main className="mx-auto max-w-lg space-y-5 px-4 py-10 text-center">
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

  return (
    <>
      <Cabecalho titulo="Análise pelo extrato" voltar="/parceiro/simular" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-4 md:max-w-2xl md:px-8 md:py-6">
        <Card className="space-y-1 bg-gelo py-3 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">Portabilidade e refinanciamento</p>
          <p className="font-bold text-titulo">CPF {mascaraCpf(sim.cpf)}</p>
          {an?.trocoPortabilidade ? <p>Troco estimado na consulta: até {moeda(an.trocoPortabilidade)}{an.bancoPortabilidade ? ` (${an.bancoPortabilidade})` : ""}</p> : null}
        </Card>
        <BeneficiosAnalisados analise={an} />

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
            <Card className="space-y-1 text-sm">
              <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-sucesso" /> Com o extrato, há empréstimo novo</CardTitle>
              <p>{moeda(conf.oferta.valorLiberado)} em {conf.oferta.prazo}x de {moeda(conf.oferta.parcela)}{conf.oferta.banco ? ` · ${conf.oferta.banco}` : ""}. Envie para a mesa: ela fecha o melhor caminho com o cliente.</p>
            </Card>
          ) : (
            <p className="rounded-xl bg-bloco p-3 text-sm">
              {conf.portabilidade ? "Com o extrato, o motor confirma o caminho de portabilidade. A mesa calcula o troco e o refin."
                : "Extrato recebido. A mesa analisa os contratos para portabilidade e refinanciamento."}
            </p>
          )
        )}

        <Card className="space-y-4">
          <Campo rotulo="Celular do cliente" name="celular" type="tel" inputMode="tel" placeholder="(27) 99999-9999"
            value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))} ajuda="Para a mesa falar com o cliente e enviar a assinatura." />
          <div className="space-y-1.5">
            <label htmlFor="obs" className="block text-sm font-medium text-titulo">Observação (opcional)</label>
            <textarea id="obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: cliente quer reduzir a parcela"
              className="w-full rounded-xl border border-borda p-3 text-base text-titulo focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20" />
          </div>
        </Card>

        {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
        <Button className="w-full" disabled={!pronto || !celularValido(celular)} carregando={enviando} onClick={enviar}>Enviar para análise da mesa</Button>
        {!pronto && <p className="text-center text-xs text-texto/80">Envie o extrato para liberar o pedido de análise.</p>}
      </main>
    </>
  );
}
