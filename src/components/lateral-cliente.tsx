"use client";

/** Lateral do cliente (29/12): conversa do WhatsApp com resposta pelo CRM, toques da rotina e regras do motor.
 *  A mesma peça na Mesa e em Vendas (Minha mesa). */
import { useEffect, useState } from "react";
import { AlertTriangle, Check, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { apiVendas, type CardKanban } from "@/lib/vendas";
import { apiMesa, type Ficha } from "@/lib/mesa";
import { soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export const ehMsgWhats = (e: { tipo: string; texto: string }) => e.tipo === "MENSAGEM" && /^(Cliente|Enviada): /.test(e.texto);

/** Conversa do WhatsApp (21/12): a mesma leitura da tela Vendas (Lansip), pelos telefones ligados ao CPF. Só leitura. */
// celular com o nono dígito (a Lansip guarda a chave sem ele: DDD + 8)
const celular11 = (t: string) => { const d = soDigitos(t).replace(/^55(?=\d{10,11}$)/, ""); return d.length === 10 && /[6-9]/.test(d[2]) ? d.slice(0, 2) + "9" + d.slice(2) : d; };
const foneBonito = (t: string) => {
  const d = celular11(t);
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : t;
};

/** Ticket e número da conversa (24/12, Carrera): para achar o cliente no painel da Lansip. Clique copia. */
function IdWhats({ telefone, ticket }: { telefone?: string; ticket?: string | null }) {
  const [ok, setOk] = useState("");
  const copiar = (v: string, q: string) => navigator.clipboard?.writeText(v).then(() => { setOk(q); setTimeout(() => setOk(""), 1500); }).catch(() => {});
  if (!telefone && !ticket) return <p className="text-xs text-texto/70">Sem número de WhatsApp ligado a este cliente.</p>;
  const chip = "rounded-full border border-borda bg-gelo px-2.5 py-0.5 text-xs font-semibold text-titulo hover:bg-bloco";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {ticket && <button type="button" className={chip} title="Copiar o ticket" onClick={() => copiar(ticket, "t")}>{ok === "t" ? "Copiado" : `Ticket #${ticket}`}</button>}
      {telefone && <button type="button" className={chip} title="Copiar o número" onClick={() => copiar(celular11(telefone), "f")}>{ok === "f" ? "Copiado" : foneBonito(telefone)}</button>}
    </div>
  );
}

/** Responder pelo CRM (24/12): o motor envia pela Lansip, assinado com o seu nome, e a LLM para de falar nessa conversa.
 *  Só texto e só até 24 h da última mensagem do cliente (regra do WhatsApp). Desligado no motor, a tela avisa e manda para a Lansip. */
function ResponderWhats({ cpf, chave, aoEnviar }: { cpf: string; chave?: string; aoEnviar: () => void }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; txt: string }>();
  useEffect(() => { setTexto(""); setAviso(undefined); }, [cpf, chave]);
  async function enviar() {
    if (!texto.trim()) return;
    setEnviando(true); setAviso(undefined);
    try {
      const r = await apiMesa.responder({ cpf, chave, texto: texto.trim() });
      if (!r.enviado) setAviso({ ok: true, txt: `Ensaio: nada foi enviado. Iria para o ticket #${r.ticket} (final ${r.numeroFinal}) assim: ${r.mensagem}` });
      else {
        setTexto(""); aoEnviar();
        const calou = r.posse === "TOMADA" || r.posse === "JA_HUMANO";
        setAviso({ ok: calou, txt: `Enviado no ticket #${r.ticket}. A mensagem aparece aqui em instantes.${calou ? " A LLM não fala mais nesta conversa." : " Atenção: a LLM não foi silenciada neste canal; acompanhe pela Lansip."}` });
      }
    } catch (e) { setAviso({ ok: false, txt: e instanceof Error ? e.message : "Não foi possível enviar agora." }); } finally { setEnviando(false); }
  }
  return (
    <div className="space-y-1.5">
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={3000} placeholder="Responder o cliente (vai assinado com o seu nome)"
        className="w-full resize-y rounded-xl border border-borda bg-white px-3 py-2 text-sm outline-none focus:border-marca" />
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-texto/60">Só texto, até 24 h da última mensagem do cliente. Fora disso, use a Lansip.</p>
        <Button className="h-8 shrink-0 px-3 text-xs" disabled={enviando || !texto.trim()} onClick={enviar}>{enviando ? "Enviando…" : "Enviar"}</Button>
      </div>
      {aviso && <p className={cn("text-xs", aviso.ok ? "text-texto/80" : "text-erro")}>{aviso.txt}</p>}
    </div>
  );
}

export function ConversaMesa({ f, chave, card }: { f: Ficha; chave?: string; card?: CardKanban }) {
  // Aberto pela fila do WhatsApp: a conversa vem pelo número do atendimento (o mesmo da tela Vendas), que pode não ser o
  // celular do cadastro. Sem esse número, ou se ele não tiver mensagens, vale o que a ficha achou pelo CPF.
  const [doCard, setDoCard] = useState<{ quando: string; texto: string }[]>();
  const [volta, setVolta] = useState(0);   // releitura depois de responder pelo CRM
  const num = chave || f.whatsapp?.telefone || "";
  useEffect(() => { setDoCard(undefined); }, [num]);
  useEffect(() => {
    if (num) apiVendas.conversa(soDigitos(num)).then(setDoCard).catch(() => setDoCard((x) => x ?? []));
  }, [num, volta]);
  const daFicha = f.linhaDoTempo.filter(ehMsgWhats);
  const msgs = [...(doCard && doCard.length ? doCard : daFicha)].sort((a, b) => a.quando.localeCompare(b.quando));
  return (
    <Card className="space-y-2">
      <CardTitle>Conversa · WhatsApp</CardTitle>
      <IdWhats telefone={card?.telefone || f.whatsapp?.telefone || f.celular} ticket={card?.ticket || f.whatsapp?.ticket} />
      {num && !doCard ? <p className="text-sm">Carregando…</p> : msgs.length === 0 ? <p className="text-sm text-texto/70">Sem mensagens no WhatsApp para este cliente.</p> : (
        <ol className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto rounded-xl bg-[#efeae2] p-3">
          {msgs.map((m, i) => {
            const cli = m.texto.startsWith("Cliente:");
            return (
              <li key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm shadow-sm [overflow-wrap:anywhere]", cli ? "self-start bg-white" : "self-end bg-[#d9fdd3]")}>
                {m.texto.replace(/^(Cliente|Enviada): /, "")}
                <span className="block text-right text-[11px] text-texto/60">{dia(m.quando)} {hora(m.quando)}</span>
              </li>
            );
          })}
        </ol>
      )}
      <ResponderWhats cpf={f.cpf} chave={chave} aoEnviar={() => { setTimeout(() => setVolta((v) => v + 1), 4000); setTimeout(() => setVolta((v) => v + 1), 12000); }} />
    </Card>
  );
}

/** Toques da rotina (21/12): o que a régua já mandou ao cliente, para o back office não repetir o contato. */
export function ToquesMesa({ f }: { f: Ficha }) {
  const t = f.toques ?? [];
  return (
    <Card className="space-y-2">
      <CardTitle>Toques da rotina · {t.length}</CardTitle>
      {t.length === 0 ? <p className="text-sm text-texto/70">Nenhum toque automático enviado a este cliente.</p> : (
        <ul className="space-y-1 text-sm">
          {t.map((x, i) => (
            <li key={i} className="flex items-baseline justify-between gap-2 border-b border-borda/60 pb-1 last:border-0">
              <span className="font-semibold text-titulo">{x.rotulo}</span>
              <span className="whitespace-nowrap text-xs text-texto/70">{dia(x.quando)} {hora(x.quando)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Caixa preta: regras aplicadas (só o time vê). As tabelas foram para o quadro "Tabelas do pedido" (29/12). */
export function CaixaPreta({ f }: { f: Ficha }) {
  const ic = { OK: <Check className="h-4 w-4 text-sucesso-texto" />, ALERTA: <AlertTriangle className="h-4 w-4 text-alerta-texto" />, BLOQUEOU: <XCircle className="h-4 w-4 text-erro" /> };
  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <CardTitle>Regras do motor</CardTitle>
        {f.caixaPreta.regras.map((r) => (
          <div key={r.regra} className="flex gap-2 text-sm">
            <span className="mt-0.5">{ic[r.resultado]}</span>
            <span><b className="text-titulo">{r.regra}</b><br />{r.detalhe}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}
