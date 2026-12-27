"use client";
import { minhasAbas } from "@/lib/acessos";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, ExternalLink, Hash, MessageCircle, Plus, RefreshCw, Tag, UserPlus, X } from "lucide-react";
import { api } from "@/lib/api";
import { AbasEquipe } from "@/components/abas-equipe";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { apiVendas, contatoDiferente, enviadoPor, faseDoCard, STATUS_ATIVOS, STATUS_ESTACIONADOS, voltaDoCard, type Fase, type Abandonados, type CardKanban, type ContratoAndamento, type Kanban, type PosseTipo } from "@/lib/vendas";
import type { EventoFicha } from "@/lib/mesa";
import { cpfValido, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { BlocoIn100, ListaDisparos, useDisparos } from "@/components/in100-disparos";

const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Cliente que chegou fora do sistema (terceiro, indicação, ligação): registra e abre a simulação. */
function NovoAtendimento({ fechar, inicial }: { fechar: () => void; inicial?: { cpf?: string; telefone?: string } }) {
  const [cpf, setCpf] = useState(inicial?.cpf ? mascaraCpf(inicial.cpf) : "");
  const [tel, setTel] = useState(inicial?.telefone ?? "");
  const [origem, setOrigem] = useState("TERCEIRO");
  const [nota, setNota] = useState("");
  const [falha, setFalha] = useState("");
  async function seguir() {
    setFalha("");
    try {
      const r = await apiVendas.novoAtendimento({ cpf: soDigitos(cpf), telefone: soDigitos(tel), origem, nota });
      if (!r.podeSimular) { setFalha("Seu usuário ainda não está ligado à venda própria. Peça o vínculo para simular."); return; }
      window.open(`/parceiro/simular/?cpf=${soDigitos(cpf)}`, "_blank", "noopener");
      fechar();
    } catch (e) { setFalha(e instanceof Error ? e.message : "Não foi possível agora."); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-label="Novo atendimento">
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5">
        <div className="flex items-center justify-between"><CardTitle>Novo atendimento</CardTitle>
          <button type="button" aria-label="Fechar" onClick={fechar} className="rounded-lg p-1.5 hover:bg-gelo"><X className="h-5 w-5" /></button></div>
        <p className="text-sm">Para cliente que chegou fora do sistema. Registra na ficha e abre a simulação na sua carteira.</p>
        <label className="block text-sm font-medium text-titulo">CPF
          <input value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} inputMode="numeric" className="mt-1 h-10 w-full rounded-xl border border-borda px-3 text-sm font-normal" /></label>
        <label className="block text-sm font-medium text-titulo">Celular (opcional)
          <input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" className="mt-1 h-10 w-full rounded-xl border border-borda px-3 text-sm font-normal" /></label>
        <label className="block text-sm font-medium text-titulo">De onde veio
          <select value={origem} onChange={(e) => setOrigem(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-borda bg-white px-2 text-sm font-normal">
            <option value="TERCEIRO">Terceiro</option><option value="INDICACAO">Indicação</option><option value="LIGACAO">Ligação</option>
            <option value="WHATSAPP_PESSOAL">WhatsApp fora da Lansip</option><option value="PRESENCIAL">Presencial</option>
          </select></label>
        <label className="block text-sm font-medium text-titulo">Anotação (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: indicado pelo parceiro X" className="mt-1 h-10 w-full rounded-xl border border-borda px-3 text-sm font-normal" /></label>
        {falha && <p className="text-sm text-erro">{falha}</p>}
        <div className="flex justify-end gap-2">
          <Button variante="secundario" className="h-10 text-sm" onClick={fechar}>Cancelar</Button>
          <Button className="h-10 text-sm" disabled={!cpfValido(cpf)} onClick={seguir}>Abrir simulação</Button>
        </div>
      </div>
    </div>
  );
}

const tempo = (min: number) => (min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 1440)} d ${Math.floor((min % 1440) / 60)} h`);
const fone = (t: string) => {
  const d = soDigitos(t).replace(/^55(?=\d{10,11}$)/, "");
  // a chave da Lansip vem sem o nono dígito: celular (começa com 6 a 9) ganha o 9 de volta na tela
  if (d.length === 10 && /[6-9]/.test(d[2])) return `(${d.slice(0, 2)}) 9${d.slice(2, 6)}-${d.slice(6)}`;
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
};

// 23/12 (direção): funil único. Cor do cartão = quem está com o cliente; também é filtro.
type Estado = "ROBO" | "ESPERA" | "TIME" | "CONTRATO";
const estadoDo = (c: CardKanban): Estado =>
  c.coluna === "ANDAMENTO" ? "CONTRATO"
    : c.posseTipo === "TIME" && !!c.responsavel && c.responsavel !== "Time (sem nome)" ? "TIME"
      : c.doTime ? "ESPERA" : "ROBO";
const ESTADO: Record<Estado, { rotulo: string; fundo: string; borda: string; selo: string; ponto: string }> = {
  ROBO: { rotulo: "Com a LLM ou o robô", fundo: "bg-sky-50", borda: "border-l-sky-500", selo: "bg-sky-100 text-sky-800", ponto: "bg-sky-500" },
  ESPERA: { rotulo: "Esperando o time assumir", fundo: "bg-orange-50", borda: "border-l-orange-500", selo: "bg-orange-500 text-white", ponto: "bg-orange-500" },
  TIME: { rotulo: "Com o time", fundo: "bg-emerald-50", borda: "border-l-emerald-600", selo: "bg-emerald-600 text-white", ponto: "bg-emerald-600" },
  CONTRATO: { rotulo: "Contrato em andamento", fundo: "bg-white", borda: "border-l-slate-400", selo: "bg-bloco text-titulo", ponto: "bg-slate-400" },
};
const seloEstado = (c: CardKanban) => {
  const e = estadoDo(c);
  if (e === "TIME") return c.responsavel;
  if (e === "ESPERA") return c.coluna === "PEDIDO" ? "Esperando o back office" : "Esperando o time assumir";
  if (e === "ROBO") return c.posseTipo === "LLM" ? "Com a LLM" : "Com o robô";
  return "Só leitura";
};
// simulou na página e não entrou na conversa: sai do quadro e vai para a lista "LP sem atendimento"
const lpSemConversa = (c: CardKanban) => !c.campanha && !c.ultimaDirecao && ["ENTROU", "QUALIFICANDO", "EXTRATO"].includes(c.coluna);
const valeTransferir = (c: CardKanban) => c.motivoTime === "Quente e parado";

const parado = (h: number) => (h < 24 ? `${Math.round(h)} h` : `${Math.floor(h / 24)} d ${Math.round(h % 24)} h`);

/** Fase da esteira do contrato em andamento, com o atraso pelo prazo da etapa (o mesmo da Mesa). */
function FaseContrato({ x, compacto }: { x: ContratoAndamento; compacto?: boolean }) {
  return (
    <div className={cn("rounded-lg border px-2 py-1.5", x.atrasado ? "border-erro/40 bg-erro-suave" : "border-borda bg-gelo")}>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-marca px-2 py-0.5 text-[11px] font-semibold text-white">{x.fase}</span>
        <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-bold", x.atrasado ? "text-erro" : "text-titulo")}>
          <Clock className="h-3 w-3" />{parado(x.horas)}{x.atrasado ? " · atrasado" : ""}</span>
      </div>
      <p className={cn("mt-1 text-[11px] uppercase text-texto/80", compacto && "line-clamp-2")}>{x.status}</p>
      {x.previsao && <p className="mt-0.5 text-[11px] font-semibold text-titulo">Previsto para {x.previsao.split("-").reverse().join("/")}{x.previsaoAviso ? ` · ${x.previsaoAviso}` : ""}</p>}
      {!compacto && (
        <p className="mt-1 text-xs text-titulo">{[x.banco, x.tabela].filter(Boolean).join(" · ")}{x.valor ? ` · ${moeda(x.valor)}` : ""}
          {x.responsavel ? ` · back office: ${x.responsavel}` : ""} · prazo da etapa {x.prazoH} h{x.outros ? ` · +${x.outros} contrato(s)` : ""}</p>)}
    </div>
  );
}

const CALOR = ["bg-sky-100 text-sky-800", "bg-amber-100 text-amber-800", "bg-orange-500 text-white"];

function CardVenda({ c, minutos, ativo, abrir }: { c: CardKanban; minutos: number; ativo: boolean; abrir: () => void }) {
  const atrasado = c.semRespostaMin !== null && c.semRespostaMin >= minutos;
  // do time e parado há 24 h ou mais: alerta vermelho (com 3 dias vai para Abandonados, na gestão)
  const parado24 = !!c.doTime && !!c.ultimaEm && Date.now() - new Date(c.ultimaEm).getTime() >= 24 * 3600e3;
  const mostraCalor = c.calor !== undefined && (c.coluna === "ENTROU" || c.coluna === "QUALIFICANDO" || c.coluna === "EXTRATO" || c.coluna === "NEGOCIACAO");
  const est = ESTADO[estadoDo(c)];
  return (
    <button type="button" onClick={abrir}
      className={cn("block w-full rounded-xl border border-l-4 p-2.5 text-left shadow-sm", est.fundo, est.borda, ativo ? "border-marca ring-2 ring-marca/20" : "border-borda")}>
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 font-semibold leading-tight text-titulo">{c.nome || "Sem nome"}</p>
        {c.ticket && <span className="inline-flex shrink-0 items-center text-[11px] font-semibold text-texto/70"><Hash className="h-3 w-3" />{c.ticket}</span>}
      </div>
      <p className="text-xs text-texto/80">{c.telefone ? fone(c.telefone) : "sem celular"} · {c.canal || "-"}{c.atendenteLansip ? ` · Lansip: ${c.atendenteLansip}` : ""}</p>
      {c.contrato && <div className="mt-1.5"><FaseContrato x={c.contrato} compacto /></div>}
      {c.transferencia?.resumo && <p className="mt-1 line-clamp-2 rounded-md bg-orange-50 px-1.5 py-1 text-[11px] text-orange-900" title={c.transferencia.resumo}>LLM: {c.transferencia.resumo}</p>}
      {c.ultima && <p className="mt-1 line-clamp-2 text-xs"><MessageCircle className="mr-1 inline h-3 w-3 text-marca" />{c.ultima}</p>}
      <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
        {parado24 && <span className="rounded-full bg-erro px-1.5 py-0.5 font-bold text-white">Parado {Math.floor((Date.now() - new Date(c.ultimaEm!).getTime()) / 864e5) >= 1 ? `${Math.floor((Date.now() - new Date(c.ultimaEm!).getTime()) / 864e5)} d` : "+24 h"}</span>}
        <span className={cn("rounded-full px-1.5 py-0.5 font-semibold", est.selo)}>{seloEstado(c)}</span>
        {c.transferencia && !c.transferencia.respondidaEm && c.transferencia.desde && estadoDo(c) === "ESPERA" && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-100 px-1.5 py-0.5 font-bold text-orange-800" title="A LLM passou para o time e ninguém respondeu ainda">
            <Clock className="h-3 w-3" />esperando há {tempo(Math.max(0, Math.floor((Date.now() - new Date(c.transferencia.desde).getTime()) / 60000)))}</span>)}
        {valeTransferir(c) && <span className="rounded-full bg-orange-600 px-1.5 py-0.5 font-bold text-white">Vale transferir</span>}
        {c.motivoTime && !valeTransferir(c) && c.motivoTime !== "Com o time" && c.coluna !== "ANDAMENTO" && !c.etiquetas.includes(c.motivoTime) && <span className="rounded-full bg-titulo px-1.5 py-0.5 font-semibold text-white">{c.motivoTime}</span>}
        {mostraCalor && <span className={cn("rounded-full px-1.5 py-0.5 font-bold", CALOR[c.calor ?? 0])}>{c.calorRotulo}</span>}
        {c.semRespostaMin !== null && (
          <span className={cn("inline-flex items-center gap-0.5 font-bold", atrasado ? "text-erro" : "text-titulo")}><Clock className="h-3 w-3" />{tempo(c.semRespostaMin)}</span>)}
        {[...c.etiquetas, ...c.manuais].map((t) => (
          <span key={t} className={cn("rounded-full px-1.5 py-0.5", t === "Pediu humano" ? "bg-erro-suave font-semibold text-erro" : t === "Pedido com o robô" ? "bg-amber-100 font-semibold text-amber-900" : c.manuais.includes(t) ? "bg-destaque-suave text-alerta-texto" : "bg-bloco text-titulo")}>{t}</span>))}
      </div>
    </button>
  );
}

function Detalhe({ c, equipe, eu, novo, salvo }: { c: CardKanban; equipe: string[]; eu: string; novo: () => void; salvo: () => void }) {
  const [conv, setConv] = useState<EventoFicha[]>();
  const [resp, setResp] = useState(c.responsavel && c.posseTipo === "TIME" ? c.responsavel : "");
  const [tags, setTags] = useState<string[]>(c.manuais);
  const [nova, setNova] = useState("");
  const [falha, setFalha] = useState("");
  useEffect(() => { setConv(undefined); if (!c.telefone) { setConv([]); return; } apiVendas.conversa(soDigitos(c.chave)).then(setConv).catch(() => setConv([])); }, [c.chave, c.telefone]);
  useEffect(() => { setResp(c.responsavel && c.posseTipo === "TIME" ? c.responsavel : ""); setTags(c.manuais); }, [c]);
  async function gravar(d: { responsavel?: string; etiquetas?: string[] }) {
    setFalha("");
    try { const r = await apiVendas.card({ chave: c.chave, ...d }); setTags(r.etiquetas); salvo(); } catch (e) { setFalha(e instanceof Error ? e.message : "Não foi possível agora."); }
  }
  const opcoes = [...new Set([eu, ...equipe, resp].filter(Boolean))];
  return (
    <div className="space-y-3">
      <Card className="space-y-3">
        <div>
          <p className="text-lg font-bold text-titulo">{c.nome || "Sem nome"}</p>
          {contatoDiferente(c.nome, c.nomeContato) && <p className="text-xs text-texto/80">nome que deu no contato: {c.nomeContato}</p>}
          <p className="text-sm">{c.telefone ? fone(c.telefone) : "sem celular"} · {c.canal || "-"}{c.ticket ? ` · ticket #${c.ticket}` : ""}{c.ticketStatus ? ` (${c.ticketStatus})` : ""}</p>
          <p className="text-sm">{c.cpf ? `CPF ${mascaraCpf(c.cpf)}` : "CPF ainda não informado"}{c.oportunidadeId ? ` · oportunidade ${c.oportunidadeId}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-1 text-xs">
          <span className={cn("rounded-full px-2 py-0.5 font-semibold", ESTADO[estadoDo(c)].selo)}>{seloEstado(c)}{c.atendenteLansip || c.atendenteId ? ` · na Lansip: ${c.atendenteLansip || `atendente ${c.atendenteId}`}` : ""}</span>
          {c.etiquetas.map((t) => <span key={t} className="rounded-full bg-bloco px-2 py-0.5 text-titulo">{t}</span>)}
        </div>
        {c.transferencia && (
          <div className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-900">
            <b>A LLM passou para o time: {c.transferencia.rotulo}</b>{c.transferencia.desde ? ` · ${hora(c.transferencia.desde)}` : ""}
            {c.transferencia.respondidaEm ? ` · time respondeu ${hora(c.transferencia.respondidaEm)}` : " · ninguém respondeu ainda"}
            {c.transferencia.resumo && <p className="mt-1">{c.transferencia.resumo}</p>}
          </div>)}
        {c.contrato && (
          <div className="space-y-1">
            <p className="text-sm font-semibold text-titulo">Contrato em andamento</p>
            <FaseContrato x={c.contrato} />
            <p className="text-xs text-texto/70">Responda pela fase do contrato. {c.contrato.atrasado ? "Está acima do prazo da etapa: vale cobrar o banco antes de responder." : "Ainda dentro do prazo da etapa."}</p>
          </div>)}
        {c.coluna === "ANDAMENTO" ? (
          <p className="rounded-xl bg-bloco px-3 py-2 text-xs text-titulo">Contrato em andamento: aqui é só leitura. Quem atua é a Mesa (abra a ficha).</p>
        ) : <>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-titulo">Responsável</p>
          <div className="flex flex-wrap gap-2">
            <select value={resp} onChange={(e) => setResp(e.target.value)} className="h-9 min-w-40 flex-1 rounded-xl border border-borda bg-white px-2 text-sm">
              <option value="">(ninguém do time)</option>{opcoes.map((n) => <option key={n} value={n}>{n === eu ? `${n} (eu)` : n}</option>)}
            </select>
            {eu && resp !== eu && <Button variante="secundario" className="h-9 text-sm" onClick={() => { setResp(eu); gravar({ responsavel: eu }); }}>Assumir</Button>}
            <Button className="h-9 text-sm" onClick={() => gravar(resp && eu && resp !== eu && resp !== c.responsavel
              ? { responsavel: resp, etiquetas: [...tags.filter((t) => !t.startsWith("Enviado por")), enviadoPor(eu)] } : { responsavel: resp })}>Salvar</Button>
          </div>
          <p className="text-xs text-texto/70">Fica registrado aqui e o lead aparece na tela Vendas de quem recebeu, com a etiqueta &ldquo;Enviado por&rdquo;. A transferência do ticket na Lansip entra depois, com ensaio.</p>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-titulo">Etiquetas do time</p>
          <div className="flex flex-wrap items-center gap-1">
            {tags.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full bg-destaque-suave px-2 py-0.5 text-xs text-alerta-texto">{t}
                <button type="button" aria-label={`Tirar ${t}`} onClick={() => gravar({ etiquetas: tags.filter((x) => x !== t) })}><X className="h-3 w-3" /></button></span>))}
            <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (nova.trim()) { gravar({ etiquetas: [...tags, nova.trim()] }); setNova(""); } }}>
              <input value={nova} onChange={(e) => setNova(e.target.value)} maxLength={30} placeholder="Ex.: Quente, Ligar 14h" className="h-8 w-40 rounded-lg border border-borda px-2 text-xs" />
              <button type="submit" className="inline-flex h-8 items-center gap-1 rounded-lg border border-borda px-2 text-xs font-semibold text-marca"><Tag className="h-3 w-3" /> Pôr</button>
            </form>
          </div>
        </div>
        </>}
        {falha && <p className="text-sm text-erro">{falha}</p>}
        <div className="flex flex-wrap gap-2">
          {c.cpf && <a href={`/equipe/mesa/?cpf=${c.cpf}`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><ExternalLink className="h-4 w-4" /> Abrir ficha</a>}
          <button type="button" onClick={novo} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-marca px-3 text-sm font-semibold text-white hover:opacity-90"><Plus className="h-4 w-4" /> Simular</button>
        </div>
      </Card>
      <Card className="space-y-2">
        <CardTitle>Conversa</CardTitle>
        {!conv ? <p className="text-sm">Carregando…</p> : conv.length === 0 ? <p className="text-sm text-texto/70">Sem mensagens no WhatsApp.</p> : (
          <ol className="max-h-[50vh] space-y-2 overflow-y-auto">
            {conv.map((m, i) => {
              const cli = m.texto.startsWith("Cliente:");
              return (
                <li key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm", cli ? "bg-bloco" : "ml-auto bg-gelo text-right")}>
                  {m.texto.replace(/^(Cliente|Enviada): /, "")}
                  <span className="block text-[11px] text-texto/60">{hora(m.quando)}</span>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}

/** Gestão (21/12): quantos clientes cada vendedor tem em cada status da tela Vendas; em vermelho, os que passaram da data. */
function StatusVendedores({ itens }: { itens: CardKanban[] }) {
  const doTime = itens.filter((c) => c.posseTipo === "TIME" && !!c.responsavel && c.responsavel !== "Time (sem nome)");
  if (!doTime.length) return null;
  const cols: [Fase, string][] = [["NOVO", "Novo"], ...STATUS_ATIVOS.map((s) => [s, s] as [Fase, string]), ["PEDIDO", "Pedido / contrato"],
    ...STATUS_ESTACIONADOS.map((s) => [s, s] as [Fase, string])];
  const pessoas = [...new Set(doTime.map((c) => c.responsavel))].sort();
  const agora = new Date();
  return (
    <details className="border-b border-borda bg-white px-4 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-titulo">Status dos vendedores · {doTime.length} clientes com {pessoas.length} {pessoas.length === 1 ? "pessoa" : "pessoas"}</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead><tr className="border-b border-borda text-texto/80">
            <th className="px-2 py-1">Vendedor</th>{cols.map(([k, n], i) => <th key={k} className={cn("px-2 py-1 text-center", i === 2 + STATUS_ATIVOS.length && "border-l border-borda")}>{n}</th>)}<th className="px-2 py-1 text-center">Total</th>
          </tr></thead>
          <tbody>{pessoas.map((p) => {
            const l = doTime.filter((c) => c.responsavel === p);
            return (
              <tr key={p} className="border-b border-borda last:border-0">
                <td className="px-2 py-1 font-semibold text-titulo">{p}</td>
                {cols.map(([k], i) => {
                  const d = l.filter((c) => faseDoCard(c) === k);
                  const venc = d.filter((c) => { const v = voltaDoCard(c); return !!v && v <= agora; }).length;
                  return <td key={k} className={cn("px-2 py-1 text-center", i === 2 + STATUS_ATIVOS.length && "border-l border-borda")}>{d.length || "·"}{venc ? <span className="ml-1 font-bold text-erro">({venc})</span> : null}</td>;
                })}
                <td className="px-2 py-1 text-center font-bold">{l.length}</td>
              </tr>);
          })}</tbody>
        </table>
        <p className="mt-1 text-[11px] text-texto/70">Entre parênteses, os que passaram da data marcada. Os da direita estão fora da esteira do vendedor até a data de volta.</p>
      </div>
    </details>
  );
}

function NomearAtendentes({ ids, feito }: { ids: string[]; feito: () => void }) {
  const [nomes, setNomes] = useState<Record<string, string>>({});
  if (!ids.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-borda bg-destaque-suave px-4 py-2 text-sm">
      <span className="font-semibold text-alerta-texto">A Lansip manda só o número do atendente. Quem é?</span>
      {ids.map((id) => (
        <form key={id} className="flex items-center gap-1" onSubmit={async (e) => { e.preventDefault(); if (nomes[id]?.trim()) { await apiVendas.atendente({ id, nome: nomes[id].trim() }); feito(); } }}>
          <label className="text-xs">nº {id}</label>
          <input value={nomes[id] ?? ""} onChange={(e) => setNomes({ ...nomes, [id]: e.target.value })} placeholder="Nome ou LLM" className="h-8 w-28 rounded-lg border border-borda bg-white px-2 text-xs" />
          <button type="submit" className="h-8 rounded-lg bg-marca px-2 text-xs font-semibold text-white">Ok</button>
        </form>
      ))}
    </div>
  );
}

type FiltroPosse = "" | PosseTipo | "MEUS";

export default function Vendas() {
  const [k, setK] = useState<Kanban>();
  const [falha, setFalha] = useState("");
  const [sel, setSel] = useState<string>();
  const [posse, setPosse] = useState<FiltroPosse>("");
  const [semResp, setSemResp] = useState(false);
  const [soRobo, setSoRobo] = useState(false);   // motor v41: pedido vivo com o robô, sem transferência
  const [canal, setCanal] = useState("");
  const [busca, setBusca] = useState("");
  const [dias, setDias] = useState(3);
  const [porNumero, setPorNumero] = useState(false);
  const [verCampanha, setVerCampanha] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<Estado | "">("");   // só os que o robô passou para o time e ninguém assumiu   // cards que ficam com o robô (funil): escondidos por padrão
  // 21/12 (Carrera): Gestão de vendas é visão macro: "geral" (o quadro inteiro numa tela) e "entrada" (lista do que entrou).
  // Minha fila e Para pegar ficam na aba Vendas; Pedido e Contrato em andamento já são colunas do quadro.
  const [visao, setVisaoEstado] = useState<"geral" | "entrada">("geral");
  useEffect(() => {
    const salvo = new URLSearchParams(window.location.search).get("visao") || localStorage.getItem("vendas:visao");
    if (salvo === "entrada") setVisaoEstado("entrada");
  }, []);
  // gestão: Encerrados (recusa/despedida, saíram do quadro) e Abandonados (do time, parados há 3 dias)
  const [gestor, setGestor] = useState(false);
  useEffect(() => {
    minhasAbas().then((a) => setGestor(a.has("gestao")));
  }, []);
  const [lista, setLista] = useState<"" | "encerrados" | "abandonados" | "lp" | "disparos">("");
  const disp = useDisparos();
  const nDisp = (disp.d?.itens ?? []).filter((i) => i.acao === "LIGAR" && !i.contatoPor).length;
  const nRobo = (k?.itens ?? []).filter((c) => c.pedidoComRobo).length;
  const [aband, setAband] = useState<Abandonados>();
  useEffect(() => { if (lista === "abandonados") apiVendas.abandonados().then(setAband).catch(() => setAband({ itens: [], total: 0, dias: 3 })); }, [lista]);
  const setVisao = (v: "geral" | "entrada") => { setVisaoEstado(v); try { localStorage.setItem("vendas:visao", v); } catch { /* sem armazenamento */ } };
  const entrada = visao === "entrada";
  const [novo, setNovo] = useState<{ cpf?: string; telefone?: string }>();
  const [atualizadoEm, setAtualizadoEm] = useState<Date>();
  const [falhasSeguidas, setFalhasSeguidas] = useState(0);
  // "Failed to fetch" = a chamada nem chegou ao motor (rede, reinício do motor ou sessão do acesso vencida). Mantém o quadro e tenta de novo.
  const carregar = useCallback(() => apiVendas.kanban(dias)
    .then((r) => { setK(r); setFalha(""); setFalhasSeguidas(0); setAtualizadoEm(new Date()); })
    .catch((e: Error) => {
      setFalhasSeguidas((n) => n + 1);
      setFalha(e instanceof TypeError || /fetch/i.test(e.message) ? "rede" : e.message);
    }), [dias]);
  useEffect(() => { carregar(); const t = setInterval(carregar, 30_000); return () => clearInterval(t); }, [carregar]);
  const [eu, setEu] = useState("");
  useEffect(() => { api.eu().then((u) => setEu(u.nome || "")).catch(() => setEu("")); }, []);
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase(); const qd = soDigitos(busca).replace(/^55(?=\d{10,11}$)/, "");
    const qk = qd.length === 11 ? qd.slice(0, 2) + qd.slice(3) : qd;   // celular digitado com o nono dígito
    // com busca, ou na Entrada, vale tudo: time, robô e campanha (é para achar qualquer ticket)
    const tudo = !!q || entrada;
    return (k?.itens ?? []).filter((c) =>
      (tudo || (verCampanha ? c.campanha : !c.campanha))
      // um quadro só (23/12): robô, esperando o time e time juntos; a LP sem conversa fica na lista própria
      && (tudo || verCampanha || !lpSemConversa(c))
      && (!filtroEstado || estadoDo(c) === filtroEstado)
      && (!posse || (posse === "MEUS" ? c.responsavel === eu : c.posseTipo === posse))
      && (!semResp || (c.semRespostaMin !== null && c.semRespostaMin >= (k?.minutos ?? 30)))
      && (!soRobo || !!c.pedidoComRobo)
      && (!canal || c.canal === canal)
      && (!q || c.nome.toLowerCase().includes(q) || (qd.length >= 3 && (c.telefone.includes(qd) || c.chave.includes(qk) || (c.ticket ?? "").includes(qd) || c.cpf.includes(qd)))));
  }, [k, posse, semResp, soRobo, canal, busca, eu, verCampanha, entrada, filtroEstado]);
  const entradaLista = useMemo(() => [...filtrados].sort((a, b) => (b.ultimaEm ?? "").localeCompare(a.ultimaEm ?? "")), [filtrados]);
  const noQuadro = useMemo(() => (k?.itens ?? []).filter((c) => !c.campanha && !lpSemConversa(c) && (!canal || c.canal === canal)), [k, canal]);
  const contaEstado = (e: Estado) => noQuadro.filter((c) => estadoDo(c) === e).length;
  const lpLista = useMemo(() => (k?.itens ?? []).filter((c) => lpSemConversa(c) && (!canal || c.canal === canal))
    .sort((a, b) => (b.ultimaEm ?? "").localeCompare(a.ultimaEm ?? "")), [k, canal]);
  const canais = useMemo(() => [...new Set((k?.itens ?? []).map((x) => x.canal).filter(Boolean))].sort(), [k]);
  const colunas = porNumero ? [...new Set(filtrados.map((c) => c.canal || "Sem número"))].sort().map((n) => ({ id: n, nome: n }))
    : (k?.colunas ?? []);
  const nomeEtapa = Object.fromEntries((k?.colunas ?? []).map((c) => [c.id, c.nome]));
  const doGrupo = (id: string) => {
    const l = filtrados.filter((c) => (porNumero ? (c.canal || "Sem número") : c.coluna) === id);
    // quem teve interação mais recente (cliente, robô ou time) sobe para o topo da coluna
    return l.sort((a, b) => (b.ultimaEm ?? "").localeCompare(a.ultimaEm ?? ""));
  };
  // o robô passou para o time e ninguém assumiu (as filas para assumir ficam na aba Vendas; aqui é só o número e o filtro)
  const it = k?.itens.find((x) => x.chave === sel) ?? aband?.itens.find((x) => x.chave === sel);
  const chip = (ativo: boolean) => cn("rounded-full px-3 py-1 text-xs font-semibold", ativo ? "bg-marca text-white" : "bg-bloco text-titulo");
  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Gestão de vendas" />
      <div className="flex flex-wrap items-center gap-2 border-b border-borda bg-white px-4 py-2">
        <div className="mr-1 inline-flex rounded-full border border-borda p-0.5" role="group" aria-label="Visão">
          <button type="button" onClick={() => setVisao("geral")} className={chip(visao === "geral")}>Visão geral</button>
          <button type="button" onClick={() => setVisao("entrada")} className={chip(entrada)}>Entrada</button>
        </div>
        <button type="button" onClick={() => { setFiltroEstado(""); setPosse(""); }} className={chip(!filtroEstado && !posse)}>Todos · {noQuadro.length}</button>
        {(["ROBO", "ESPERA", "TIME"] as Estado[]).map((e) => (
          <button key={e} type="button" onClick={() => { setFiltroEstado(filtroEstado === e ? "" : e); setPosse(""); }}
            className={cn("inline-flex items-center gap-1.5", chip(filtroEstado === e))}>
            <span className={cn("h-2.5 w-2.5 rounded-full", ESTADO[e].ponto)} />{ESTADO[e].rotulo} · {contaEstado(e)}</button>))}
        {eu && <button type="button" onClick={() => { setPosse(posse === "MEUS" ? "" : "MEUS"); setFiltroEstado(""); }} className={chip(posse === "MEUS")}>Meus</button>}
        <button type="button" onClick={() => setSemResp(!semResp)} className={cn("rounded-full px-3 py-1 text-xs font-semibold", semResp ? "bg-erro text-white" : "bg-erro-suave text-erro")}>
          Sem resposta há +{k?.minutos ?? 30} min</button>
        <button type="button" onClick={() => setSoRobo(!soRobo)} title="Cliente com pedido em andamento, atendimento aberto e a LLM não transferiu para o time"
          className={cn("rounded-full px-3 py-1 text-xs font-semibold", soRobo ? "bg-amber-600 text-white" : nRobo ? "bg-amber-100 text-amber-900" : "bg-bloco text-titulo")}>Pedido com o robô · {nRobo}</button>
        <button type="button" onClick={() => setLista(lista === "disparos" ? "" : "disparos")} title="O lembrete do WhatsApp não chegou ao cliente: o time liga"
          className={cn("rounded-full px-3 py-1 text-xs font-semibold", lista === "disparos" ? "bg-erro text-white" : nDisp ? "bg-erro-suave text-erro" : "bg-bloco text-titulo")}>Disparo não chegou · {nDisp}</button>
        <button type="button" onClick={() => setLista(lista === "lp" ? "" : "lp")} title="Simulou na página e não entrou na conversa. Quando responder, entra no quadro."
          className={chip(lista === "lp")}>LP sem atendimento · {lpLista.length}</button>
        <button type="button" onClick={() => setVerCampanha(!verCampanha)} title="Passaram do prazo da prospecção sem responder e seguiram para campanha"
          className={chip(verCampanha)}>Foram para campanha · {(k?.itens ?? []).filter((c) => c.campanha).length}</button>
        {gestor && <>
          <button type="button" onClick={() => setLista(lista === "encerrados" ? "" : "encerrados")} title="O robô ou o time recusou ou se despediu e o cliente não voltou a escrever. Saíram do quadro do dia."
            className={chip(lista === "encerrados")}>Encerrados · {k?.totalEncerrados ?? 0}</button>
          <button type="button" onClick={() => setLista(lista === "abandonados" ? "" : "abandonados")} title="Cards do time parados há 3 dias ou mais (olha 7 dias)"
            className={cn("rounded-full px-3 py-1 text-xs font-semibold", lista === "abandonados" ? "bg-erro text-white" : "bg-erro-suave text-erro")}>Abandonados{aband ? ` · ${aband.total}` : ""}</button>
        </>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, celular, ticket ou CPF" className="h-9 w-52 rounded-xl border border-borda px-2 text-sm" />
          <select value={canal} onChange={(e) => setCanal(e.target.value)} className="h-9 rounded-xl border border-borda bg-white px-2 text-sm">
            <option value="">Todos os números</option>{canais.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))} className="h-9 rounded-xl border border-borda bg-white px-2 text-sm" aria-label="Janela">
            <option value={1}>Último dia</option><option value={3}>3 dias</option><option value={7}>7 dias</option></select>
          <label className="inline-flex items-center gap-1.5 text-sm font-medium text-titulo">
            <input type="checkbox" checked={porNumero} onChange={(e) => setPorNumero(e.target.checked)} className="h-4 w-4 accent-marca" /> Agrupar por número</label>
          <Button variante="secundario" className="h-9 text-sm" onClick={carregar}><RefreshCw className="h-4 w-4" /> Atualizar</Button>
          <Button className="h-9 text-sm" onClick={() => setNovo({})}><UserPlus className="h-4 w-4" /> Novo atendimento</Button>
        </div>
      </div>
      {!entrada && k?.regraTime && (
        <p className="border-b border-borda bg-white px-4 py-1.5 text-xs text-texto/70">
          Um cartão por atendimento. Cor = quem está com o cliente. <b className="text-orange-700">Vale transferir</b>: quente e parado há {k.regraTime.paradoMin} min com {moeda(k.regraTime.valorMin)} ou mais. Contrato em andamento é só leitura.
        </p>)}
      <BlocoIn100 />
      {gestor && !!k?.totalSemCartao && (
        <details className="border-b border-borda bg-erro-suave px-4 py-2 text-sm text-erro">
          <summary className="cursor-pointer font-semibold">{k.totalSemCartao} {k.totalSemCartao === 1 ? "cliente escreveu e não tem cartão" : "clientes escreveram e não têm cartão"} (conferência pela Meta, últimos {k.dias} dias)</summary>
          <ul className="mt-1 space-y-0.5 text-xs text-titulo">
            {(k.semCartao ?? []).map((x) => (
              <li key={x.telefone}>{x.ticket ? `#${x.ticket}` : "sem atendimento"} · {fone(x.telefone.replace(/^55(?=\d{10,11}$)/, ""))} · última mensagem {x.ultimaMsgEm ? hora(x.ultimaMsgEm) : "-"}</li>))}
          </ul>
        </details>)}
      {gestor && k && <StatusVendedores itens={k.itens} />}
      <NomearAtendentes ids={k?.atendentesSemNome ?? []} feito={carregar} />
      {falha && (
        <p className="px-4 pt-2 text-sm text-erro">
          {falha === "rede"
            ? (falhasSeguidas >= 3
              ? "O quadro não atualiza há alguns minutos. Recarregue a página (o acesso pode ter pedido login de novo)."
              : `Não atualizou agora${atualizadoEm ? `; mostrando o quadro de ${atualizadoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}. Tento de novo em 30 s.`)
            : falha}
          {" "}<button type="button" onClick={() => window.location.reload()} className="font-semibold underline">Recarregar</button>
        </p>)}
      <div className="flex gap-4 p-4">
        {lista === "disparos" ? (
          <ListaDisparos d={disp.d} gestao={gestor} registrado={disp.ler} />
        ) : lista === "encerrados" ? (
          <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-borda bg-white">
            <p className="border-b border-borda px-3 py-2 text-sm font-semibold text-titulo">Encerrados nos últimos {k?.dias ?? 3} dias · {k?.totalEncerrados ?? 0} · voltam ao quadro se o cliente escrever de novo</p>
            <ul className="max-h-[calc(100dvh-230px)] divide-y divide-borda overflow-y-auto">
              {(k?.encerrados ?? []).map((c) => (
                <li key={c.chave} className="grid grid-cols-[110px_minmax(0,1.3fr)_minmax(0,1.5fr)_auto] items-center gap-3 px-3 py-2 text-sm">
                  <span className="text-xs text-texto/70">{c.em ? hora(c.em) : "-"}<br />{c.ticket ? `#${c.ticket}` : ""}</span>
                  <b className="truncate text-titulo">{c.nome || "Sem nome"}</b>
                  <span className="truncate text-xs font-semibold text-titulo">{c.motivo}</span>
                  <span className="rounded-full bg-bloco px-1.5 py-0.5 text-[11px] font-semibold text-titulo">parou em {nomeEtapa[c.coluna] ?? c.coluna}</span>
                </li>))}
              {(k?.encerrados ?? []).length === 0 && <li className="px-3 py-2 text-sm text-texto/70">Nada encerrado.</li>}
            </ul>
          </div>
        ) : lista === "abandonados" ? (
          <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-borda bg-white">
            <p className="border-b border-borda px-3 py-2 text-sm font-semibold text-titulo">Do time e parados há {aband?.dias ?? 3} dias ou mais · {aband?.total ?? "…"} · abra para reatribuir</p>
            <ul className="max-h-[calc(100dvh-230px)] divide-y divide-borda overflow-y-auto">
              {(aband?.itens ?? []).map((c) => (
                <li key={c.chave}>
                  <button type="button" onClick={() => setSel(c.chave)} className={cn("grid w-full grid-cols-[90px_minmax(0,1.3fr)_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gelo", sel === c.chave && "bg-gelo")}>
                    <span className="text-xs font-bold text-erro">{Math.floor(c.paradoMin / 1440)} d parado<br /><span className="font-normal text-texto/70">{c.ticket ? `#${c.ticket}` : ""}</span></span>
                    <b className="truncate text-titulo">{c.nome || "Sem nome"}</b>
                    <span className="truncate text-xs">{c.responsavel || "sem dono"} · {c.motivoTime}</span>
                    <span className="rounded-full bg-bloco px-1.5 py-0.5 text-[11px] font-semibold text-titulo">{nomeEtapa[c.coluna] ?? c.coluna}</span>
                  </button>
                </li>))}
              {aband && aband.itens.length === 0 && <li className="px-3 py-2 text-sm text-texto/70">Nenhum abandonado.</li>}
            </ul>
          </div>
        ) : lista === "lp" ? (
          <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-borda bg-white">
            <p className="border-b border-borda px-3 py-2 text-sm font-semibold text-titulo">LP sem atendimento · {lpLista.length} · simulou na página e não entrou na conversa. Quando responder, entra na Entrada.</p>
            <ul className="max-h-[calc(100dvh-230px)] divide-y divide-borda overflow-y-auto">
              {lpLista.slice(0, 400).map((c) => (
                <li key={c.chave}>
                  <button type="button" onClick={() => setSel(c.chave)} className={cn("grid w-full grid-cols-[110px_minmax(0,1.3fr)_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gelo", sel === c.chave && "bg-gelo")}>
                    <span className="text-xs text-texto/70">último evento<br />{c.ultimaEm ? hora(c.ultimaEm) : "-"}</span>
                    <span className="min-w-0"><b className="block truncate text-titulo">{c.nome || "Sem nome"}</b><span className="text-xs text-texto/80">{c.telefone ? fone(c.telefone) : "sem celular"} · {c.canal || "-"}</span></span>
                    <span className="truncate text-xs">{[c.valor ? `quer ${moeda(c.valor)}` : "", c.produto].filter(Boolean).join(" · ")}</span>
                    <span className="flex flex-wrap justify-end gap-1 text-[11px]">
                      <span className="rounded-full bg-bloco px-1.5 py-0.5 font-semibold text-titulo">não respondeu</span>
                      {c.calor !== undefined && <span className={cn("rounded-full px-1.5 py-0.5 font-bold", CALOR[c.calor])}>{c.calorRotulo}</span>}
                    </span>
                  </button>
                </li>))}
              {lpLista.length === 0 && <li className="px-3 py-2 text-sm text-texto/70">Nenhuma simulação sem conversa.</li>}
            </ul>
          </div>
        ) : entrada ? (
          <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-borda bg-white">
            <p className="border-b border-borda px-3 py-2 text-sm font-semibold text-titulo">Tudo o que entrou nos últimos {k?.dias ?? 3} dias · {entradaLista.length} · do mais novo para o mais antigo</p>
            <ul className="max-h-[calc(100dvh-230px)] divide-y divide-borda overflow-y-auto">
              {entradaLista.slice(0, 400).map((c) => (
                <li key={c.chave}>
                  <button type="button" onClick={() => setSel(c.chave)} className={cn("grid w-full grid-cols-[90px_minmax(0,1.3fr)_minmax(0,2fr)_auto] items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gelo", sel === c.chave && "bg-gelo")}>
                    <span className="text-xs text-texto/70">{c.ultimaEm ? hora(c.ultimaEm) : "-"}<br />{c.ticket ? `#${c.ticket}` : ""}</span>
                    <span className="min-w-0"><b className="block truncate text-titulo">{c.nome || "Sem nome"}</b><span className="text-xs text-texto/80">{c.telefone ? fone(c.telefone) : "sem celular"} · {c.canal || "-"}</span></span>
                    <span className="min-w-0 truncate text-xs">{c.ultimaDirecao === "IN" ? "Cliente: " : ""}{c.ultima || "-"}</span>
                    <span className="flex flex-wrap justify-end gap-1 text-[11px]">
                      <span className="rounded-full bg-bloco px-1.5 py-0.5 font-semibold text-titulo">{nomeEtapa[c.coluna] ?? c.coluna}</span>
                      {c.calor !== undefined && <span className={cn("rounded-full px-1.5 py-0.5 font-bold", CALOR[c.calor])}>{c.calorRotulo}</span>}
                      <span className={cn("rounded-full px-1.5 py-0.5 font-semibold", c.campanha ? "bg-bloco text-texto/70" : c.doTime ? "bg-sucesso-suave text-sucesso-texto" : "bg-gelo text-marca")}>
                        {c.campanha ? "Campanha" : c.doTime ? (c.posseTipo === "TIME" && c.responsavel ? `Time: ${c.responsavel}` : `Time: ${c.motivoTime}`) : "Robô"}</span>
                    </span>
                  </button>
                </li>))}
            </ul>
          </div>
        ) : (
        // quadro inteiro numa tela: as colunas dividem a largura (agrupado por número pode ter muitos grupos: aí rola de lado)
        <div className={cn("min-w-0 flex-1 gap-2 pb-2", porNumero ? "flex overflow-x-auto" : "grid")}
          style={porNumero ? undefined : { gridTemplateColumns: `repeat(${Math.max(1, colunas.length)}, minmax(0, 1fr))` }}>
          {!k && !falha && <p className="text-sm">Carregando…</p>}
          {colunas.map((col) => {
            const ordem = (k?.colunas ?? []).map((x) => x.id as string);
            const cs = porNumero ? doGrupo(col.id).sort((a, b) => ordem.indexOf(a.coluna) - ordem.indexOf(b.coluna)) : doGrupo(col.id);
            return (
              <section key={col.id} className={cn("flex min-w-0 flex-col rounded-2xl bg-bloco/60 p-1.5", porNumero && "w-72 shrink-0")}>
                <header className="mb-2 flex items-center justify-between px-1">
                  <p className="truncate text-sm font-bold text-titulo">{col.id === "ENTROU" && !porNumero ? "Entrada" : col.nome}</p>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-titulo">{cs.length}</span>
                </header>
                <div className="max-h-[calc(100dvh-210px)] space-y-2 overflow-y-auto pr-0.5">
                  {cs.length === 0 && <p className="px-1 text-xs text-texto/60">Nada aqui.</p>}
                  {cs.slice(0, 150).map((c, i) => (
                    <div key={c.chave}>
                      {porNumero && (i === 0 || cs[i - 1].coluna !== c.coluna) && <p className="px-1 text-[10px] font-semibold uppercase text-texto/60">{nomeEtapa[c.coluna]}</p>}
                      <CardVenda c={c} minutos={k?.minutos ?? 30} ativo={sel === c.chave} abrir={() => setSel(c.chave)} />
                    </div>))}
                  {cs.length > 150 && <p className="px-1 text-xs text-texto/70">+{cs.length - 150}. Use a busca ou os filtros.</p>}
                </div>
              </section>
            );
          })}
        </div>
        )}
        {it && (
          <aside className="fixed inset-y-0 right-0 z-30 w-[420px] max-w-full overflow-y-auto border-l border-borda bg-white p-4 shadow-2xl">
            <div className="mb-2 flex justify-end"><button type="button" aria-label="Fechar" onClick={() => setSel(undefined)} className="rounded-lg p-1.5 hover:bg-gelo"><X className="h-5 w-5" /></button></div>
            <Detalhe c={it} eu={eu} equipe={k?.equipe ?? []} novo={() => setNovo({ cpf: it.cpf, telefone: it.telefone })} salvo={carregar} />
          </aside>
        )}
      </div>
      {novo && <NovoAtendimento inicial={novo} fechar={() => setNovo(undefined)} />}
    </div>
  );
}
