"use client";
import { Suspense, useEffect, useState } from "react";
import { ComoFazer } from "@/components/como-fazer";
import { useSearchParams } from "next/navigation";
import { Check, Circle, FileCheck2, FileWarning, MessageCircle } from "lucide-react";
import { Cabecalho } from "@/components/cabecalho";
import { LinkCliente } from "@/components/link-cliente";
import { EnvioDocumento } from "@/components/envio-documento";
import { useDocumentos } from "@/lib/use-documentos";
import { SeloStatus } from "@/components/selo-status";
import { Card, CardTitle } from "@/components/ui/card";
import { estilosBotao } from "@/components/ui/button";
import { api } from "@/lib/api";
import { dataHora, mascaraCpf, moeda, totaisDasLinhas } from "@/lib/formato";
import { ESTEIRA, STATUS } from "@/lib/status";
import type { Pedido } from "@/lib/tipos";
import { cn } from "@/lib/utils";

function DocumentosDoPedido({ protocolo, aoMudar }: { protocolo: string; aoMudar: () => void }) {
  const alvo = { protocolo };
  const { status, recarregar } = useDocumentos(alvo);
  const docs = status?.docs ?? {};
  const depois = () => { recarregar(); aoMudar(); };
  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-titulo">Documentos</h2>
      <EnvioDocumento alvo={alvo} tipo="EXTRATO" titulo="Extrato do INSS" rotuloBotao="Enviar extrato" situacao={docs.EXTRATO} onEnviado={depois}
        ajuda={<>Histórico de Empréstimo Consignado emitido <strong>hoje</strong> no Meu INSS (PDF).</>} />
      <EnvioDocumento alvo={alvo} tipo={docs.RG ? "RG" : docs.CIN ? "CIN" : docs.CNH ? "CNH" : "RG"} escolherIdentidade rotuloBotao="Enviar documento" titulo="Documento com foto"
        situacao={docs.RG ?? docs.CIN ?? docs.CNH} onEnviado={depois} ajuda="RG, CIN ou CNH do cliente, frente e verso." />
      {docs.CARTAO_BENEFICIO && (
        <EnvioDocumento alvo={alvo} tipo="CARTAO_BENEFICIO" titulo="Foto do cartão do benefício" situacao={docs.CARTAO_BENEFICIO} onEnviado={depois} />
      )}
    </div>
  );
}

function Detalhe() {
  const protocolo = useSearchParams().get("p") ?? "";
  const [p, setP] = useState<Pedido | null>();
  useEffect(() => { api.pedido(protocolo).then((x) => setP(x ?? null)); }, [protocolo]);

  if (p === undefined) return (<><Cabecalho titulo="Pedido" voltar="/parceiro/pedidos" /><p className="py-10 text-center text-sm">Carregando…</p></>);
  if (p === null) return (<><Cabecalho titulo="Pedido" voltar="/parceiro/pedidos" /><p className="py-10 text-center text-sm">Pedido não encontrado.</p></>);

  const quando = Object.fromEntries(p.eventos.map((e) => [e.status, e.quando]));
  const naoAprovado = p.status === "NAO_APROVADO";
  const etapas = naoAprovado
    ? [...ESTEIRA.filter((s) => quando[s]), "NAO_APROVADO" as const]
    : p.status === "AGUARDANDO_DOCUMENTOS" ? ["AGUARDANDO_DOCUMENTOS" as const, ...ESTEIRA] : ESTEIRA;
  const atual = etapas.indexOf(p.status);
  const falta = STATUS[p.status].falta;

  return (
    <>
      <Cabecalho titulo={`Pedido ${p.protocolo}`} voltar="/parceiro/pedidos" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-4 md:max-w-3xl md:px-8 md:py-6">
        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-bold text-titulo">{p.cliente.nome}</p>
              <p className="text-sm">CPF {mascaraCpf(p.cliente.cpf)}</p>
            </div>
            <SeloStatus status={p.status} />
          </div>
          {p.tipo === "AUMENTO" && (
            <p className="rounded-lg bg-sucesso-suave p-3 text-sm text-sucesso-texto">Pré-digitação do aumento do reajuste. O pedido sai quando o reajuste entrar na margem do cliente.</p>
          )}
          {p.linhas && p.linhas.length > 0 ? (
            <div className="rounded-lg bg-bloco p-3 text-sm">
              <ul className="divide-y divide-borda">
                {p.linhas.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3 py-1.5">
                    <span>
                      <span className="block font-semibold text-titulo">
                        {l.tipo === "NOVO" ? "Novo" : l.tipo === "PORTABILIDADE" ? "Portabilidade" : "Aumento (pré-digitação)"}
                        {l.especie ? ` · ${l.especie}` : ""}{l.nbFinal ? ` · final ${l.nbFinal}` : ""}
                      </span>
                      <span className="text-xs">
                        {l.tipo === "PORTABILIDADE" ? `${(l.contratos ?? []).length} contrato(s) · troco${l.banco ? ` · ${l.banco}` : ""}`
                          : `${l.prazo}x de ${moeda(l.parcela ?? 0)}${l.banco ? ` · ${l.banco}` : ""}${l.tipo === "AUMENTO" ? " · sai no reajuste" : ""}`}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-titulo">{moeda((l.tipo === "PORTABILIDADE" ? l.troco : l.valor) ?? 0)}</span>
                  </li>
                ))}
              </ul>
              <p className="flex justify-between border-t border-borda pt-1.5 font-bold text-titulo">
                <span>Total hoje</span><span>{moeda(totaisDasLinhas(p.linhas).hoje)}</span>
              </p>
              {totaisDasLinhas(p.linhas).aumento > 0 && (
                <p className="flex justify-between text-sucesso-texto"><span>+ Aumento no reajuste</span><span>{moeda(totaisDasLinhas(p.linhas).aumento)}</span></p>
              )}
            </div>
          ) : p.tipo === "ANALISE" ? (
            <div className="rounded-lg bg-bloco p-3 text-sm">
              <p className="font-semibold text-titulo">Análise de portabilidade e refinanciamento</p>
              <p>{p.oferta.valorLiberado > 0 ? `Troco estimado na consulta: até ${moeda(p.oferta.valorLiberado)}. ` : ""}A mesa confirma os valores com o extrato.</p>
            </div>
          ) : (
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-bloco p-3 text-center">
            <div><p className="text-xs">Valor</p><p className="font-bold text-titulo">{moeda(p.oferta.valorLiberado)}</p></div>
            <div><p className="text-xs">Parcela</p><p className="font-bold text-titulo">{moeda(p.oferta.parcela)}</p></div>
            <div><p className="text-xs">Prazo</p><p className="font-bold text-titulo">{p.oferta.prazo}x</p></div>
          </div>
          )}
        </Card>

        {(falta || naoAprovado) && (
          <Card className={cn(naoAprovado ? "border-erro/30 bg-erro-suave text-erro" : "border-destaque/40 bg-destaque-suave text-alerta-texto")}>
            <p className="text-sm font-semibold">{naoAprovado ? "Por que não foi aprovado" : "O que falta"}</p>
            <p className="text-sm">{naoAprovado ? p.motivo : falta}</p>
          </Card>
        )}

        <Card>
          <CardTitle className="mb-3">Andamento</CardTitle>
          <ol className="space-y-0">
            {etapas.map((s, i) => {
              const feito = i < atual || (i === atual && s === "PAGA");
              const agora = i === atual && s !== "PAGA";
              const erro = s === "NAO_APROVADO";
              return (
                <li key={s} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < etapas.length - 1 && <span className={cn("absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-0.5", i < atual ? "bg-marca" : "bg-borda")} />}
                  <span className={cn("relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                    erro ? "bg-erro text-white" : feito ? "bg-marca text-white" : agora ? "border-2 border-destaque bg-white" : "border-2 border-borda bg-white")}>
                    {feito && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    {agora && !erro && <Circle className="h-2.5 w-2.5 fill-destaque text-destaque" />}
                  </span>
                  <div className="-mt-0.5">
                    <p className={cn("text-sm", agora || feito || erro ? "font-semibold text-titulo" : "text-texto/60")}>{STATUS[s].rotulo}</p>
                    {quando[s] && <p className="text-xs">{dataHora(quando[s])}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        {["PAGA", "NAO_APROVADO"].includes(p.status) ? (
          <Card className="space-y-2">
            <CardTitle>Documentos</CardTitle>
            {p.documentos.map((d) => (
              <div key={d.tipo} className="flex items-center justify-between rounded-lg bg-bloco p-3 text-sm">
                <span className="flex items-center gap-2">
                  {d.enviado ? <FileCheck2 className="h-4 w-4 text-sucesso" /> : <FileWarning className="h-4 w-4 text-destaque" />}
                  {d.tipo === "DOCUMENTO_PESSOAL" ? "Documento pessoal" : "Extrato do INSS"}
                </span>
                <span className="text-xs font-semibold">{d.enviado ? "Enviado" : "Não enviado"}</span>
              </div>
            ))}
          </Card>
        ) : (
          <DocumentosDoPedido protocolo={p.protocolo} aoMudar={() => api.pedido(protocolo).then((x) => x && setP(x))} />
        )}

        {p.status !== "NAO_APROVADO" && <LinkCliente protocolo={p.protocolo} />}
        {(p.status === "AGUARDANDO_ASSINATURA" || p.status === "ANUENCIA") && (   // junto com o link de assinatura
          <div className="space-y-2">
            <p className="text-sm font-semibold text-titulo">Ajude o cliente: desbloqueio e aceite no Meu INSS</p>
            <ComoFazer tema="desbloqueio" />
            <ComoFazer tema="anuencia" aberto={p.status === "ANUENCIA"} />
          </div>
        )}

        <p className="text-center text-xs">Emitido por {p.agente} em {dataHora(p.criadoEm)}</p>
        <a href="#" className={estilosBotao("secundario", "w-full")}><MessageCircle className="h-5 w-5" /> Falar com o suporte</a>
      </main>
    </>
  );
}

export default function DetalhePedido() {
  return (
    <Suspense>
      <Detalhe />
    </Suspense>
  );
}
