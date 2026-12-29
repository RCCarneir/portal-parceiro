"use client";
/**
 * MINHA MESA do vendedor (21/12; na barra se chama "Vendas", e o kanban virou "Gestão de vendas"): a tela de trabalho de quem vende, no esqueleto da Mesa.
 * O kanban (/equipe/vendas) fica como visão da gestão: atendimento da LLM e com quem estão os leads.
 * - Topo: status da lista do vendedor (etiqueta fixa no card) e a fila "Para pegar", com as mesmas regras do kanban.
 * - Esquerda: Esteira (os leads do vendedor), Meu dia e Agenda (tarefas da Mesa com o nome dele).
 * - Centro: cliente, potencial de crédito com a simulação do parceiro, agendar, pedidos, contratos e histórico.
 * - Direita: conversa do WhatsApp (leitura; a resposta continua na Lansip).
 * Não tem rota nova no motor: usa o kanban, a ficha e as tarefas da Mesa e a simulação do portal.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ExternalLink, IdCard, Clock, Hash, Layers, ListTodo, MessageCircle, Phone, RefreshCw, Search, Send, Undo2 } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { DadosFicha, DocumentosFicha } from "@/components/ficha-cliente";
import { ResultadoSimulacao } from "@/components/resultado-simulacao";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { apiComissoes } from "@/lib/comissoes";
import { CaixaPreta, ConversaMesa, ToquesMesa } from "@/components/lateral-cliente";
import { cpfValido, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import { apiMesa, type EventoFicha, type Ficha, type Tarefa, type TipoTarefa, TIPOS_TAREFA } from "@/lib/mesa";
import type { Simulacao } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { BlocoIn100, ListaDisparos, useDisparos } from "@/components/in100-disparos";
import {
  aguardaTime, apiVendas, comStatus, contatoDiferente, estacionado, etiquetaDeStatus, motivoDoCard, pegarBack, REGRA_STATUS, statusDoCard,
  STATUS_ATIVOS, STATUS_ESTACIONADOS, faseDoCard as fase, temPedido, voltaDoCard, type CardKanban, type Fase, type Kanban, type StatusVendedor,
} from "@/lib/vendas";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const diaHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const tempo = (min: number) => (min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 1440)} d ${Math.floor((min % 1440) / 60)} h`);
const fone = (t: string) => {
  const d = soDigitos(t).replace(/^55(?=\d{10,11}$)/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : t;
};
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const COR_STATUS: Record<StatusVendedor, string> = {
  "Em negociação": "bg-gelo text-marca",
  "Analisando proposta": "bg-gelo text-marca",
  "Aguardando documentos": "bg-gelo text-marca",
  "Ajuste interno": "bg-destaque-suave text-alerta-texto",
  "Aceitou, emitir pedido": "bg-sucesso-suave text-sucesso-texto",
  "Sem limite no momento": "bg-bloco text-titulo",
  "Não aceitou": "bg-bloco text-titulo",
  "Não responde": "bg-bloco text-titulo",
  "Fora do perfil": "bg-bloco text-texto/70",
  Perdido: "bg-erro-suave text-erro",
};
// Filtro do topo. "" = a esteira do dia: em atendimento + estacionados cuja data de volta chegou.
type Filtro = "" | StatusVendedor | "NOVO" | "PEDIDO" | "SEM_RESPOSTA";
const curta = (d: Date) => d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
/** Voltou: estacionado cuja data chegou (Perdido e Fora do perfil não voltam). */
const voltou = (c: CardKanban, agora = new Date()) => { const st = statusDoCard(c); const v = voltaDoCard(c); return estacionado(st) && !!v && v <= agora; };
const naEsteira = (c: CardKanban) => !estacionado(statusDoCard(c)) || voltou(c);

function SeloStatus({ c }: { c: CardKanban }) {
  const st = statusDoCard(c);
  if (st && fase(c) !== "PEDIDO") return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", COR_STATUS[st])}>{voltou(c) ? `Voltou · ${st}` : st}</span>;
  if (temPedido(c)) return <span className="rounded-full bg-sucesso-suave px-2 py-0.5 text-[11px] font-semibold text-sucesso-texto">{c.naEsteira || "Pedido"}</span>;
  return <span className="rounded-full bg-bloco px-2 py-0.5 text-[11px] font-semibold text-texto/80">Novo / a contatar</span>;
}

// nomes curtos só na linha do topo (a linha cabe numa tela de notebook)
const CURTO: Partial<Record<StatusVendedor, string>> = { "Aguardando documentos": "Aguardando docs", "Aceitou, emitir pedido": "Aceitou", "Sem limite no momento": "Sem limite" };
/** Linha do topo, como a da Mesa: um quadro por status com o total; em vermelho, os que passaram da data. */
function StatusTopo({ meus, filtro, escolher, minutos }: { meus: CardKanban[]; filtro: Filtro; escolher: (f: Filtro) => void; minutos: number }) {
  const agora = new Date();
  const caixa = (f: Filtro, nome: string, l: CardKanban[], extra?: React.ReactNode, cor?: string) => (
    <button key={f || "dia"} type="button" onClick={() => escolher(f)}
      className={cn("min-w-[84px] shrink-0 rounded-xl border px-2 py-1.5 text-left", filtro === f ? "border-marca bg-marca text-white" : cor ?? "border-borda bg-white text-titulo hover:border-marca/40")}>
      <span className="block whitespace-nowrap text-[11px] font-semibold leading-tight">{nome}</span>
      <span className="flex items-baseline gap-1.5"><b className="text-xl leading-tight">{l.length}</b>{extra}</span>
    </button>
  );
  const atrasados = (l: CardKanban[]) => l.filter((c) => { const v = voltaDoCard(c); return !!v && v <= agora; }).length;
  const selo = (n: number, rotulo: string, ativo: boolean, tom = "erro") => n > 0 &&
    <span className={cn("whitespace-nowrap rounded-full px-1.5 text-[11px] font-bold", ativo ? "bg-white text-erro" : tom === "erro" ? "bg-erro-suave text-erro" : "bg-destaque-suave text-alerta-texto")}>{n} {rotulo}</span>;
  const de = (st: Fase) => meus.filter((c) => fase(c) === st);
  const semResp = meus.filter((c) => naEsteira(c) && c.semRespostaMin !== null && c.semRespostaMin >= minutos);
  return (
    <div className="flex flex-wrap items-stretch gap-1.5 px-4 py-2">
      {caixa("", "Esteira do dia", meus.filter(naEsteira), selo(meus.filter((c) => voltou(c)).length, "voltaram", filtro === "", "alerta"), filtro === "" ? undefined : "border-marca/40 bg-gelo text-titulo hover:border-marca")}
      <span className="mx-1 w-px self-stretch bg-borda" aria-hidden />
      {caixa("NOVO", "Novo / a contatar", de("NOVO"))}
      {STATUS_ATIVOS.map((st) => caixa(st, CURTO[st] ?? st, de(st), selo(atrasados(de(st)), "na data", filtro === st)))}
      {caixa("PEDIDO", "Pedido / contrato", de("PEDIDO"))}
      {caixa("SEM_RESPOSTA", `Sem resposta +${minutos}min`, semResp, undefined, filtro === "SEM_RESPOSTA" ? undefined : semResp.length ? "border-erro/40 bg-erro-suave text-erro" : undefined)}
      <span className="mx-1 w-px self-stretch bg-borda" aria-hidden />
      {STATUS_ESTACIONADOS.map((st) => caixa(st, CURTO[st] ?? st, de(st), REGRA_STATUS[st].data !== "sem" && selo(atrasados(de(st)), "voltaram", filtro === st, "alerta"),
        filtro === st ? undefined : "border-borda bg-bloco text-titulo hover:border-marca/40"))}
    </div>
  );
}

/** Mudar o status: pede a data de volta (obrigatória em alguns) e o motivo; com CPF, a volta entra na agenda da Mesa. */
function MudarStatus({ c, para, sugestaoDias, salvar, cancelar, gravando }: {
  c: CardKanban; para: StatusVendedor | ""; sugestaoDias?: number; gravando: boolean; cancelar: () => void;
  salvar: (d: { status: StatusVendedor | ""; volta: Date | null; motivo: string; nota: string }) => void;
}) {
  const regra = para ? REGRA_STATUS[para] : undefined;
  const padrao = () => {
    const dias = sugestaoDias ?? regra?.dias;
    if (!dias) return "";
    const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(10, 0, 0, 0);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`;
  };
  const [quando, setQuando] = useState(padrao);
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const falta = (regra?.data === "obrigatoria" && !quando) || (!!regra?.motivos && !motivo);
  return (
    <form className="space-y-2 rounded-xl border border-marca/40 bg-gelo p-3 text-sm"
      onSubmit={(e) => { e.preventDefault(); if (!falta) salvar({ status: para, volta: regra?.data !== "sem" && quando ? new Date(quando) : null, motivo, nota: nota.trim() }); }}>
      <p className="font-semibold text-titulo">Mudar para &ldquo;{para || "Novo / a contatar"}&rdquo;{regra ? <span className="font-normal text-texto/80"> · {regra.dica}</span> : null}</p>
      <div className="flex flex-wrap items-end gap-2">
        {regra?.motivos && (
          <label className="text-xs font-semibold text-texto/80">Motivo
            <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-0.5 block h-10 rounded-xl border border-borda bg-white px-2 text-sm font-normal text-titulo">
              <option value="">Escolha</option>{regra.motivos.map((m) => <option key={m} value={m}>{m}</option>)}
            </select></label>)}
        {regra && regra.data !== "sem" && (
          <label className="text-xs font-semibold text-texto/80">{estacionado(para) ? "Volta para a esteira em" : "Falar de novo em"}{regra.data === "obrigatoria" ? " *" : " (opcional)"}
            <input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} className="mt-0.5 block h-10 rounded-xl border border-borda bg-white px-2 text-sm font-normal text-titulo" /></label>)}
        <label className="min-w-48 flex-1 text-xs font-semibold text-texto/80">Anotação (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={150} placeholder={c.cpf ? "Vai para o histórico do cliente" : "Fica no histórico quando tiver CPF"}
            className="mt-0.5 block h-10 w-full rounded-xl border border-borda bg-white px-2 text-sm font-normal" /></label>
        <Button className="h-10 text-sm" disabled={falta} carregando={gravando}>Salvar</Button>
        <Button type="button" variante="fantasma" className="h-10 text-sm" onClick={cancelar}>Cancelar</Button>
      </div>
      {!c.cpf && regra?.data !== "sem" && <p className="text-xs text-texto/70">Sem CPF, a data fica no card (a esteira mostra quando chegar); com CPF, entra também em Meu dia e na Agenda.</p>}
    </form>
  );
}

function CardEsteira({ c, nome, minutos, ativo, abrir }: { c: CardKanban; nome?: string; minutos: number; ativo: boolean; abrir: () => void }) {
  const atrasado = c.semRespostaMin !== null && c.semRespostaMin >= minutos;
  const enviado = c.manuais.find((t) => t.startsWith("Enviado por"));
  return (
    <button type="button" onClick={abrir}
      className={cn("block w-full rounded-xl border bg-white p-3 text-left shadow-sm", ativo ? "border-marca ring-2 ring-marca/20" : "border-borda hover:border-marca/40")}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap gap-1"><SeloStatus c={c} />
          {enviado && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">{enviado}</span>}</span>
        {c.semRespostaMin !== null
          ? <span className={cn("inline-flex shrink-0 items-center gap-0.5 text-xs font-bold", atrasado ? "text-erro" : "text-titulo")}><Clock className="h-3 w-3" />{tempo(c.semRespostaMin)}</span>
          : c.ultimaEm && <span className="shrink-0 text-xs text-texto/70">{diaHora(c.ultimaEm)}</span>}
      </div>
      <p className="mt-1.5 line-clamp-1 font-bold text-titulo">{c.nome || nome || "Sem nome"}</p>
      {contatoDiferente(c.nome || nome, c.nomeContato) && <p className="line-clamp-1 text-xs text-texto/80">contato: {c.nomeContato}</p>}
      <p className="text-xs text-texto/80">{c.telefone ? fone(c.telefone) : "sem celular"} · {c.canal || "-"}{c.cpf ? "" : " · sem CPF"}</p>
      {(() => { const v = voltaDoCard(c); const m = motivoDoCard(c); return v || m ? (
        <p className={cn("mt-1 text-xs font-semibold", v && v <= new Date() ? "text-erro" : "text-titulo")}>
          {v && <><CalendarDays className="mr-1 inline h-3 w-3" />{curta(v)}</>}{v && m ? " · " : ""}{m}</p>) : null; })()}
      {c.ultima && <p className="mt-1 line-clamp-2 text-xs"><MessageCircle className="mr-1 inline h-3 w-3 text-marca" />{c.ultimaDirecao === "OUT" ? "Você/robô: " : ""}{c.ultima}</p>}
    </button>
  );
}

function ListaTarefas({ tarefas, abrir, concluir, agenda }: { tarefas: Tarefa[]; abrir: (t: Tarefa) => void; concluir: (t: Tarefa) => void; agenda?: boolean }) {
  if (!tarefas.length) return <p className="rounded-xl border border-dashed border-borda p-4 text-sm text-texto/70">{agenda ? "Nada agendado para os próximos 7 dias." : "Nada para hoje. Agende o próximo contato na ficha do cliente."}</p>;
  const agora = new Date();
  const grupos = agenda
    ? [...new Set(tarefas.map((t) => new Date(t.quando).toDateString()))].map((d) => ({ titulo: new Date(d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }), l: tarefas.filter((t) => new Date(t.quando).toDateString() === d) }))
    : [{ titulo: `Atrasadas · ${tarefas.filter((t) => new Date(t.quando) < agora && !mesmoDia(new Date(t.quando), agora)).length}`, l: tarefas.filter((t) => new Date(t.quando) < agora && !mesmoDia(new Date(t.quando), agora)) },
      { titulo: `Hoje · ${tarefas.filter((t) => mesmoDia(new Date(t.quando), agora)).length}`, l: tarefas.filter((t) => mesmoDia(new Date(t.quando), agora)) }].filter((g) => g.l.length);
  return (
    <div className="space-y-3">
      {grupos.map((g) => (
        <div key={g.titulo} className="space-y-2">
          <p className={cn("text-xs font-bold uppercase tracking-wide", g.titulo.startsWith("Atrasadas") ? "text-erro" : "text-titulo")}>{g.titulo}</p>
          {g.l.map((t) => (
            <div key={t.id} className="rounded-xl border border-borda bg-white p-3 text-sm shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", TIPOS_TAREFA[t.tipo].cor)}>{TIPOS_TAREFA[t.tipo].rotulo}</span>
                <span className={cn("text-xs font-semibold", new Date(t.quando) < agora ? "text-erro" : "text-titulo")}>{agenda ? hora(t.quando) : diaHora(t.quando)}</span>
              </div>
              <button type="button" onClick={() => abrir(t)} className="mt-1 block text-left font-bold text-titulo hover:underline">{t.cliente.nome || mascaraCpf(t.cliente.cpf)}</button>
              <p className="text-texto/90">{t.titulo}</p>
              <button type="button" onClick={() => concluir(t)} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-marca"><Check className="h-3.5 w-3.5" /> Feito</button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Potencial de crédito: a mesma simulação do parceiro, consultada no clique (a consulta usa o INSS) e guardada enquanto a tela estiver aberta. */
function Potencial({ cpf, sim, consultar, consultando, falha, reversao }: { cpf: string; sim?: Simulacao; consultar: (cpf: string) => void; consultando: boolean; falha: string; reversao?: { banco?: string; rotulo: string } }) {
  const [cpfTxt, setCpfTxt] = useState("");
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>Potencial de crédito</CardTitle>
          <p className="text-xs text-texto/80">Consignado INSS · novo, portabilidade e aumento · a mesma conta da simulação do parceiro</p>
        </div>
        {cpf && sim && <div className="flex flex-col items-end gap-0.5">
          <Button variante="secundario" className="h-9 text-sm" carregando={consultando} onClick={() => consultar(cpf)}><RefreshCw className="h-4 w-4" /> Consultar de novo</Button>
          <span className="max-w-64 text-right text-[11px] text-texto/70">Consulta de até 21 dias é reaproveitada, sem custo. Vencida, o birô é consultado de novo e a consulta é paga.</span>
        </div>}
      </div>
      {!cpf ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (cpfValido(cpfTxt)) consultar(soDigitos(cpfTxt)); }}>
          <p className="w-full text-sm">O cliente ainda não passou o CPF. Peça na conversa e digite aqui para ver o potencial.</p>
          <input value={cpfTxt} onChange={(e) => setCpfTxt(mascaraCpf(e.target.value))} inputMode="numeric" placeholder="000.000.000-00"
            className="h-10 w-48 rounded-xl border border-borda px-3 text-sm" />
          <Button className="h-10 text-sm" disabled={!cpfValido(cpfTxt)} carregando={consultando}>Ver potencial</Button>
          {cpfTxt.length === 14 && !cpfValido(cpfTxt) && <span className="text-sm text-erro">Confira o CPF.</span>}
        </form>
      ) : !sim ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button className="h-10 text-sm" carregando={consultando} onClick={() => consultar(cpf)}>Ver potencial do cliente</Button>
          <span className="text-xs text-texto/70">Consulta o benefício no INSS agora, como na simulação do parceiro.</span>
        </div>
      ) : (
        <ResultadoSimulacao key={`${sim.id}-${sim.criadaEm}`} sim={sim} embutido reversao={reversao} />
      )}
      {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
    </Card>
  );
}

function Agendar({ cpf, eu, feito }: { cpf: string; eu: string; feito: () => void }) {
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<TipoTarefa>("RETORNO");
  const [quando, setQuando] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || !quando) return;
    setSalvando(true); setMsg("");
    try {
      await apiMesa.agendar({ cpf, tipo, titulo: titulo.trim(), quando: new Date(quando).toISOString(), setor: "VENDAS", responsavel: eu || undefined });
      setTitulo(""); setQuando(""); setMsg("Agendado. Aparece em Meu dia e na Agenda."); feito();
    } catch { setMsg("Não foi possível agendar agora."); } finally { setSalvando(false); }
  }
  return (
    <Card className="space-y-2">
      <CardTitle>Agendar próximo contato</CardTitle>
      {!cpf ? <p className="text-sm text-texto/70">A agenda da Mesa é por CPF: com o CPF do cliente, dá para agendar o retorno.</p> : (
        <form onSubmit={salvar} className="flex flex-wrap gap-2">
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} placeholder="O que fazer (ex.: ligar para fechar com o filho)"
            className="h-10 min-w-56 flex-1 rounded-xl border border-borda px-3 text-sm" />
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoTarefa)} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
            {(["RETORNO", "ANALISE", "DOCUMENTO", "OUTRA"] as TipoTarefa[]).map((t) => <option key={t} value={t}>{TIPOS_TAREFA[t].rotulo}</option>)}
          </select>
          <input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} className="h-10 rounded-xl border border-borda px-2 text-sm" />
          <Button className="h-10 text-sm" carregando={salvando} disabled={!titulo.trim() || !quando}><CalendarDays className="h-4 w-4" /> Agendar</Button>
        </form>
      )}
      {msg && <p className="text-sm text-texto/80">{msg}</p>}
    </Card>
  );
}

function Historico({ f, recarregar }: { f: Ficha; recarregar: () => void }) {
  const [nota, setNota] = useState("");
  return (
    <Card className="space-y-2">
      <CardTitle>Histórico do cliente</CardTitle>
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!nota.trim()) return; await apiMesa.registrar(f.cpf, "NOTA", nota.trim()).catch(() => undefined); setNota(""); recarregar(); }}>
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} placeholder="Anotar (ex.: cliente pediu retorno depois das 14h)" className="h-10 flex-1 rounded-xl border border-borda px-3 text-sm" />
        <Button variante="secundario" className="h-10 text-sm" disabled={!nota.trim()}>Anotar</Button>
      </form>
      {f.linhaDoTempo.length === 0 ? <p className="text-sm text-texto/70">Nada registrado ainda.</p> : (
        <ol className="max-h-80 space-y-2 overflow-y-auto border-l-2 border-borda pl-3 text-sm">
          {f.linhaDoTempo.map((ev, i) => (
            <li key={i}><span className="text-xs text-texto/70">{diaHora(ev.quando)} · {ev.tipo.toLowerCase()}{ev.quem ? ` · ${ev.quem}` : ""}</span><br />{ev.texto}</li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function Conversa({ c }: { c?: CardKanban }) {
  const [conv, setConv] = useState<EventoFicha[]>();
  useEffect(() => {
    setConv(undefined);
    if (!c?.telefone) { setConv([]); return; }
    const ler = () => apiVendas.conversa(soDigitos(c.chave)).then(setConv).catch(() => setConv((x) => x ?? []));
    ler();
    const t = setInterval(ler, 30_000);
    return () => clearInterval(t);
  }, [c?.chave, c?.telefone]);
  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>Conversa · WhatsApp</CardTitle>
        {c?.ticket && <span className="inline-flex items-center text-xs font-semibold text-texto/70"><Hash className="h-3 w-3" />{c.ticket}{c.canal ? ` · ${c.canal}` : ""}</span>}
      </div>
      {!c ? <p className="text-sm text-texto/70">Abra um atendimento na esteira para ver a conversa.</p>
        : !conv ? <p className="text-sm">Carregando…</p>
        : conv.length === 0 ? <p className="text-sm text-texto/70">Sem mensagens no WhatsApp.</p> : (
        <ol className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto rounded-xl bg-[#efeae2] p-3">
          {[...conv].sort((a, b) => a.quando.localeCompare(b.quando)).map((m, i) => {
            const cli = m.texto.startsWith("Cliente:");
            return (
              <li key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm shadow-sm", cli ? "self-start bg-white" : "self-end bg-[#d9fdd3]")}>
                {m.texto.replace(/^(Cliente|Enviada): /, "")}
                <span className="block text-right text-[11px] text-texto/60">{diaHora(m.quando)}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-xs text-texto/70">Para responder, use a Lansip. O envio por aqui entra depois, com ensaio.</p>
    </Card>
  );
}

export default function MinhaMesa() {
  const [verDisp, setVerDisp] = useState(false);
  const disp = useDisparos();
  const nDisp = (disp.d?.itens ?? []).filter((i) => i.acao === "LIGAR" && !i.contatoPor).length;
  const [k, setK] = useState<Kanban>();
  const [falha, setFalha] = useState("");
  const [eu, setEu] = useState("");
  const [perfil, setPerfil] = useState<string | null>(null);
  const [aba, setAba] = useState<"esteira" | "dia" | "agenda">("esteira");
  const [filtro, setFiltro] = useState<Filtro>("");
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState<string>();            // chave do card aberto
  const [cpfAvulso, setCpfAvulso] = useState<string>(); // tarefa de cliente que não está na esteira
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [ficha, setFicha] = useState<Ficha>();
  const [sims, setSims] = useState<Record<string, Simulacao>>({});
  const [consultando, setConsultando] = useState(false);
  const [falhaSim, setFalhaSim] = useState("");
  const [cpfDigitado, setCpfDigitado] = useState<Record<string, string>>({});   // CPF que o vendedor digitou num lead sem CPF
  const [pegando, setPegando] = useState("");
  const [gravando, setGravando] = useState(false);
  const [verDados, setVerDados] = useState(false);
  // nome pelo CPF quando o card do WhatsApp chega sem nome (o cadastro do motor tem)
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const [mudando, setMudando] = useState<{ chave: string; para: StatusVendedor | "" }>();

  useEffect(() => { api.eu().then((u) => setEu(u.nome || "")).catch(() => setEu("")); }, []);
  useEffect(() => { apiComissoes.eu().then((e) => setPerfil(e.perfil)).catch(() => setPerfil(null)); }, []);
  const carregar = useCallback(() => apiVendas.kanban(7).then((r) => { setK(r); setFalha(""); })
    .catch((e: Error) => setFalha(e instanceof TypeError || /fetch/i.test(e.message) ? "Sem conexão com o motor agora. Tentando de novo em 30 s." : e.message)), []);
  useEffect(() => { carregar(); const t = setInterval(carregar, 30_000); return () => clearInterval(t); }, [carregar]);
  const carregarTarefas = useCallback(() => apiMesa.tarefas().then(setTarefas).catch(() => undefined), []);
  useEffect(() => { carregarTarefas(); }, [carregarTarefas]);

  const meus = useMemo(() => (k?.itens ?? []).filter((c) => !!eu && c.responsavel === eu), [k, eu]);
  useEffect(() => {
    const faltam = [...new Set(meus.filter((c) => !c.nome && c.cpf.length === 11 && nomes[c.cpf] === undefined).map((c) => c.cpf))].slice(0, 20);
    if (!faltam.length) return;
    setNomes((n) => ({ ...n, ...Object.fromEntries(faltam.map((x) => [x, ""])) }));   // marca como pedido: não repete
    faltam.forEach((x) => apiMesa.busca(x).then((r) => { const a = r.find((y) => y.cpf === x) ?? r[0]; if (a?.nome) setNomes((n) => ({ ...n, [x]: a.nome })); }).catch(() => undefined));
  }, [meus, nomes]);
  const minutos = k?.minutos ?? 30;
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase(); const qd = soDigitos(busca);
    return meus.filter((c) => passa(c, filtro, minutos)
      && (!q || c.nome.toLowerCase().includes(q) || (qd.length >= 3 && (c.telefone.includes(qd) || c.cpf.includes(qd) || (c.ticket ?? "").includes(qd)))))
      // primeiro o que passou da data (mais antigo no topo), depois o cliente esperando resposta, depois o que mexeu por último
      .sort((a, b) => {
        const agora = Date.now(); const va = voltaDoCard(a)?.getTime() ?? Infinity; const vb = voltaDoCard(b)?.getTime() ?? Infinity;
        const da = va <= agora ? va : Infinity; const db = vb <= agora ? vb : Infinity;
        return (da === db ? 0 : da < db ? -1 : 1) || (b.semRespostaMin ?? -1) - (a.semRespostaMin ?? -1) || (b.ultimaEm ?? "").localeCompare(a.ultimaEm ?? "");
      });
  }, [meus, filtro, busca, minutos]);

  // fila "Para pegar" de vendas, com as mesmas regras do kanban. A do back office saiu daqui e fica na Mesa (22/12, Carrera).
  const pegarV = useMemo(() => (k?.itens ?? []).filter(aguardaTime).sort((a, b) => (a.ultimaEm ?? "").localeCompare(b.ultimaEm ?? "")), [k]);
  const faixas = perfil !== "BACK" ? [{ titulo: "Para pegar · Vendas", lista: pegarV }] : [];
  const nomeEtapa = Object.fromEntries((k?.colunas ?? []).map((c) => [c.id, c.nome]));
  const assumir = async (c: CardKanban) => {
    if (!eu) return;
    setPegando(c.chave);
    try {
      // confere na hora: se alguém já pegou, não passa por cima
      const atual = (await apiVendas.kanban(7, true)).itens.find((x) => x.chave === c.chave);
      if (atual && !aguardaTime(atual) && !pegarBack(atual) && atual.responsavel !== eu) setFalha(`${atual.responsavel} já assumiu este cliente.`);
      else { await apiVendas.card({ chave: c.chave, responsavel: eu }); setSel(c.chave); setCpfAvulso(undefined); setAba("esteira"); setFiltro(""); }
      carregar();
    } catch (e) { setFalha(e instanceof Error ? e.message : "Não foi possível agora."); } finally { setPegando(""); }
  };

  // 29/12 (Carrera): atalho da Mesa (/equipe/minha-mesa/?cpf=...[&reversao=1]) abre o cliente aqui para consultar e emitir
  const [reversao, setReversao] = useState<{ contrato: string; rotulo: string; banco?: string }>();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = soDigitos(q.get("cpf") ?? "");
    if (c.length !== 11) return;
    setSel(undefined); setCpfAvulso(c); setAba("esteira");
    if (q.get("reversao")) {
      try { const r = JSON.parse(localStorage.getItem("mesa:reversao") || "null"); if (r && r.cpf === c && Date.now() - r.em < 2 * 3600e3) setReversao(r); } catch { /* sem reversão */ }
    }
  }, []);
  const card = (k?.itens ?? []).find((x) => x.chave === sel);
  const cpf = card ? (card.cpf || cpfDigitado[card.chave] || "") : (cpfAvulso ?? "");
  const lerFicha = useCallback(() => { if (cpf) apiMesa.ficha(cpf).then(setFicha).catch(() => setFicha(undefined)); else setFicha(undefined); }, [cpf]);
  useEffect(() => { setFicha(undefined); setFalhaSim(""); setVerDados(false); lerFicha(); }, [lerFicha]);
  useEffect(() => { if (ficha?.cpf && ficha.nome) setNomes((n) => (n[ficha.cpf] ? n : { ...n, [ficha.cpf]: ficha.nome })); }, [ficha]);

  const minhasTarefas = useMemo(() => tarefas.filter((t) => !t.feita && !!eu && t.responsavel === eu)
    .sort((a, b) => a.quando.localeCompare(b.quando)), [tarefas, eu]);
  const fimHoje = new Date(); fimHoje.setHours(23, 59, 59, 999);
  const em7 = new Date(fimHoje.getTime() + 7 * 864e5);
  const doDia = minhasTarefas.filter((t) => new Date(t.quando) <= fimHoje);
  const daAgenda = minhasTarefas.filter((t) => new Date(t.quando) > new Date() && new Date(t.quando) <= em7);
  const abrirTarefa = (t: Tarefa) => {
    const c = meus.find((x) => x.cpf === t.cliente.cpf);
    if (c) { setSel(c.chave); setCpfAvulso(undefined); } else { setSel(undefined); setCpfAvulso(t.cliente.cpf); }
  };

  async function consultar(c: string) {
    setConsultando(true); setFalhaSim("");
    try {
      const r = await api.simular(c);
      setSims((s) => ({ ...s, [c]: r }));
      if (card && !card.cpf) setCpfDigitado((m) => ({ ...m, [card.chave]: c }));
    } catch (e) { setFalhaSim(e instanceof Error ? e.message : "Não foi possível consultar agora."); } finally { setConsultando(false); }
  }
  async function gravarCard(d: { responsavel?: string; etiquetas?: string[] }) {
    if (!card) return;
    setGravando(true);
    try { await apiVendas.card({ chave: card.chave, ...d }); await carregar(); } catch (e) { setFalha(e instanceof Error ? e.message : "Não foi possível agora."); } finally { setGravando(false); }
  }
  async function salvarStatus(d: { status: StatusVendedor | ""; volta: Date | null; motivo: string; nota: string }) {
    if (!card) return;
    await gravarCard({ etiquetas: comStatus(card.manuais, d.status, { volta: d.volta, motivo: d.motivo }) });
    if (cpf) {
      const texto = `Vendas: ${d.status || "Novo / a contatar"}${d.motivo ? ` (${d.motivo})` : ""}${d.volta ? `, volta ${curta(d.volta)}` : ""}${d.nota ? `. ${d.nota}` : ""}`;
      await apiMesa.registrar(cpf, "STATUS", texto).catch(() => undefined);
      if (d.volta && d.status) await apiMesa.agendar({ cpf, tipo: d.status === "Analisando proposta" ? "ANALISE" : d.status === "Aguardando documentos" ? "DOCUMENTO" : "RETORNO",
        titulo: `${d.status}${d.motivo ? ` (${d.motivo})` : ""}${d.nota ? `: ${d.nota}` : ""}`.slice(0, 200), quando: d.volta.toISOString(), setor: "VENDAS", responsavel: eu || undefined }).catch(() => undefined);
      carregarTarefas(); lerFicha();
    }
    setMudando(undefined);
  }
  const passar = (quem: string) => { if (quem && confirmarSaida(card, quem)) { gravarCard({ responsavel: quem }); setSel(undefined); } };

  const nome = ficha?.nomeInss || card?.nomeInss || card?.nome || ficha?.nome || "";
  const doInss = !!(ficha?.nomeInss || card?.nomeInss);
  const contato = contatoDiferente(nome || (cpf ? nomes[cpf] : ""), card?.nomeContato);
  const st = card ? statusDoCard(card) : "";

  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Vendas" />
      <div className="border-b border-borda bg-white">
        <div className="flex flex-wrap items-center gap-2 px-4 pt-2">
          <span className="text-xs font-bold uppercase tracking-wide text-texto/80">Meus clientes · {meus.length}</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-texto/60" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, celular, CPF ou ticket" className="h-9 w-56 rounded-xl border border-borda pl-8 pr-2 text-sm" />
            </div>
            <Button variante="secundario" className="h-9 text-sm" onClick={() => { carregar(); carregarTarefas(); }}><RefreshCw className="h-4 w-4" /> Atualizar</Button>
          </div>
        </div>
        <div className="flex items-stretch">
          <div className="min-w-0 flex-1"><StatusTopo meus={meus} filtro={filtro} minutos={minutos} escolher={(f) => { setFiltro(f); setAba("esteira"); setVerDisp(false); }} /></div>
          <button type="button" onClick={() => setVerDisp(!verDisp)} title="O lembrete do WhatsApp não chegou ao cliente: ligue para ele"
            className={cn("my-2 mr-4 shrink-0 rounded-xl border px-2 py-1.5 text-left", verDisp ? "border-erro bg-erro text-white" : nDisp ? "border-erro/40 bg-erro-suave text-erro" : "border-borda bg-white text-titulo")}>
            <span className="block whitespace-nowrap text-[11px] font-semibold leading-tight">Disparo não chegou</span><b className="text-xl leading-tight">{nDisp}</b></button>
        </div>
      </div>
      <BlocoIn100 />
      {verDisp && <div className="border-b border-borda p-4"><ListaDisparos d={disp.d} registrado={disp.ler} /></div>}
      {perfil !== "VENDAS" && (
        <p className="border-b border-borda bg-white px-4 py-1.5 text-xs text-texto/70">
          A fila do WhatsApp do back office fica na <a href="/equipe/mesa/" className="font-semibold text-marca underline">Mesa</a>, no topo.</p>)}
      {faixas.map((fx) => (
        <div key={fx.titulo} className={cn("border-b border-borda px-4 py-2", fx.lista.length ? "bg-destaque-suave" : "bg-white")}>
          <p className={cn("mb-1.5 text-sm font-bold", fx.lista.length ? "text-alerta-texto" : "text-texto/60")}>{fx.titulo} · {fx.lista.length}{fx.lista.length ? " · quem espera há mais tempo primeiro. Quem assumir, leva." : " · ninguém esperando agora."}</p>
          {fx.lista.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {fx.lista.slice(0, 30).map((c) => (
                <div key={c.chave} className="w-64 shrink-0 rounded-xl border-2 border-destaque bg-white p-2 text-sm shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <b className="line-clamp-1 text-titulo">{c.nome || "Sem nome"}</b>
                    {c.ticket && <span className="shrink-0 text-[11px] font-semibold text-texto/70">#{c.ticket}</span>}
                  </div>
                  <p className="line-clamp-1 text-xs text-texto/80">{c.motivoTime || "Pediu humano"} · {nomeEtapa[c.coluna] ?? c.coluna}{c.ultimaEm ? ` · ${hora(c.ultimaEm)}` : ""}</p>
                  <Button className="mt-1.5 h-8 w-full text-xs" disabled={!eu || pegando === c.chave} onClick={() => assumir(c)}>
                    {pegando === c.chave ? "Assumindo…" : eu ? "Assumir" : "Entre com seu login para assumir"}</Button>
                </div>))}
            </div>)}
        </div>))}
      {falha && <p className="px-4 pt-2 text-sm text-erro">{falha}</p>}

      <div className="grid gap-4 p-4 xl:grid-cols-[330px_minmax(0,1fr)_400px]">
        <aside className="space-y-3">
          <div className="flex rounded-xl border border-borda bg-white p-1 text-sm">
            {([["esteira", "Esteira", Layers, 0], ["dia", "Meu dia", ListTodo, doDia.length], ["agenda", "Agenda", CalendarDays, 0]] as const).map(([v, t, I, n]) => (
              <button key={v} type="button" onClick={() => setAba(v)}
                className={cn("flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 font-semibold", aba === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                <I className="h-4 w-4" /> {t}{n ? <span className={cn("rounded-full px-1.5 text-[11px] font-bold", aba === v ? "bg-white text-marca" : "bg-marca text-white")}>{n}</span> : null}
              </button>
            ))}
          </div>
          {aba === "esteira" ? (
            <div className="space-y-2">
              <p className="flex justify-between text-xs font-bold uppercase tracking-wide text-texto/80"><span>{filtro === "" ? "Esteira do dia" : filtro === "NOVO" ? "Novo / a contatar" : filtro === "PEDIDO" ? "Pedido / contrato" : filtro === "SEM_RESPOSTA" ? "Sem resposta" : filtro} · {lista.length}</span><span className="font-normal normal-case">data vencida primeiro</span></p>
              {!k ? <p className="text-sm">Carregando…</p> : !eu ? <p className="text-sm">Entre com seu login para ver os seus atendimentos.</p>
                : lista.length === 0 ? <p className="rounded-xl border border-dashed border-borda p-4 text-sm text-texto/70">{filtro || busca ? "Nenhum atendimento neste filtro." : "Nenhum atendimento com você agora. Assuma um da fila \"Para pegar\" acima."}</p>
                : lista.map((c) => <CardEsteira key={c.chave} c={c} nome={nomes[c.cpf]} minutos={minutos} ativo={c.chave === sel} abrir={() => { setSel(c.chave); setCpfAvulso(undefined); }} />)}
            </div>
          ) : aba === "dia" ? (
            <ListaTarefas tarefas={doDia} abrir={abrirTarefa} concluir={(t) => apiMesa.concluir(t.id).then(carregarTarefas)} />
          ) : (
            <ListaTarefas tarefas={daAgenda} abrir={abrirTarefa} concluir={(t) => apiMesa.concluir(t.id).then(carregarTarefas)} agenda />
          )}
        </aside>

        <main className="min-w-0 space-y-4">
          {!card && !cpfAvulso ? (
            <Card><p className="text-sm">Escolha um atendimento na esteira (ou uma tarefa em &ldquo;Meu dia&rdquo;) para abrir o cliente.</p></Card>
          ) : (<>
            <Card className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold text-titulo">{nome || (cpf && nomes[cpf]) || "Sem nome"}</h1>
                    {cpf && <button type="button" onClick={() => setVerDados((v) => !v)} aria-expanded={verDados}
                      className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold", verDados ? "border-marca bg-marca text-white" : "border-borda bg-white text-marca hover:border-marca/40")}>
                      <IdCard className="h-4 w-4" /> Dados cadastrais</button>}
                    {cpf && <a href={`/equipe/mesa/?cpf=${cpf}`} target="_blank" rel="noopener"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-marca/40 bg-gelo px-2.5 text-sm font-semibold text-marca hover:border-marca">
                      <ExternalLink className="h-4 w-4" /> Status na Mesa{ficha && ficha.esteira.length ? ` · ${ficha.esteira.length}` : ""}</a>}
                  </div>
                  {(doInss || contato) && <p className="text-xs text-texto/80">{doInss ? "Nome do INSS" : ""}{doInss && contato ? " · " : ""}{contato ? `nome que deu no contato: ${contato}` : ""}</p>}
                  <p className="text-sm">{cpf ? `CPF ${mascaraCpf(cpf)}` : "CPF ainda não informado"}{card?.telefone ? ` · ${fone(card.telefone)}` : ficha?.celular ? ` · ${fone(ficha.celular)}` : ""}{card?.canal ? ` · ${card.canal}` : ""}{card?.ticket ? ` · ticket #${card.ticket}` : ""}</p>
                  {card && <p className="text-sm text-texto/80">{card.responsavel === eu ? "Com você" : `Com ${card.responsavel || "ninguém do time"}`}{card.contrato ? ` · contrato em ${card.contrato.fase} (${card.contrato.banco})` : card.naEsteira ? ` · na esteira: ${card.naEsteira}` : ""}</p>}
                  {!card && <p className="text-sm text-texto/80">Cliente da sua agenda, fora da esteira de atendimentos.</p>}
                </div>
                {card && (
                  <label className="text-sm">
                    <span className="mb-1 block text-xs font-semibold text-texto/80">Status na minha lista</span>
                    <select value={mudando?.chave === card.chave ? mudando.para : st} disabled={gravando}
                      onChange={(e) => setMudando({ chave: card.chave, para: e.target.value as StatusVendedor | "" })}
                      className="h-10 w-60 rounded-xl border border-borda bg-white px-2 text-sm">
                      <option value="">Novo / a contatar</option>
                      <optgroup label="Em atendimento">{STATUS_ATIVOS.map((x) => <option key={x} value={x}>{x}</option>)}</optgroup>
                      <optgroup label="Sai da esteira (volta na data)">{STATUS_ESTACIONADOS.map((x) => <option key={x} value={x}>{x}</option>)}</optgroup>
                    </select>
                    {(voltaDoCard(card) || motivoDoCard(card)) && <span className="mt-1 block text-xs text-texto/80">{voltaDoCard(card) ? `Volta ${curta(voltaDoCard(card)!)}` : ""}{voltaDoCard(card) && motivoDoCard(card) ? " · " : ""}{motivoDoCard(card)}</span>}
                  </label>
                )}
              </div>
              {cpf && verDados && <DadosFicha cpf={cpf} fechar={() => setVerDados(false)} />}
              {card && mudando?.chave === card.chave && (
                <MudarStatus key={`${card.chave}-${mudando.para}`} c={card} para={mudando.para} gravando={gravando} cancelar={() => setMudando(undefined)} salvar={salvarStatus}
                  sugestaoDias={mudando.para === "Sem limite no momento" && cpf && sims[cpf]?.analise?.margemComplementar ? diasAte2001() : undefined} />
              )}
              {card && (
                <div className="flex flex-wrap items-center gap-2">
                  {card.telefone && <a href={`tel:${soDigitos(card.telefone)}`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Phone className="h-4 w-4" /> Ligar</a>}
                  <select value="" onChange={(e) => passar(e.target.value)} disabled={gravando} aria-label="Passar para"
                    className="h-9 rounded-xl border border-borda bg-white px-2 text-sm font-semibold text-marca">
                    <option value="">Passar para…</option>
                    {(k?.equipe ?? []).filter((n) => n !== eu).map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <button type="button" disabled={gravando} onClick={() => { if (confirmarSaida(card, "")) { gravarCard({ responsavel: "" }); setSel(undefined); } }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Undo2 className="h-4 w-4" /> Soltar o lead</button>
                  {card.manuais.filter((t) => !etiquetaDeStatus(t)).map((t) => <span key={t} className="rounded-full bg-destaque-suave px-2 py-0.5 text-xs text-alerta-texto">{t}</span>)}
                </div>
              )}
            </Card>

            {reversao && cpf === cpfAvulso && (
              <p className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-alerta-texto"><b>Pedido de reversão</b> do contrato {reversao.contrato}{reversao.banco ? ` no ${reversao.banco}` : ""} ({reversao.rotulo}). Consulte o potencial: {reversao.banco ? `onde a tabela do motor for do ${reversao.banco}, já vem a próxima opção escolhida. ` : ""}O pedido sai marcado como reversão.</p>
            )}
            <Potencial cpf={cpf} sim={cpf ? sims[cpf] : undefined} consultar={consultar} consultando={consultando} falha={falhaSim} reversao={reversao && cpf === cpfAvulso ? reversao : undefined} />

            <Agendar cpf={cpf} eu={eu} feito={() => { carregarTarefas(); lerFicha(); }} />

            {ficha && <DocumentosFicha f={ficha} recarregar={lerFicha} />}

            {ficha ? (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="space-y-3">
                  <div>
                    <CardTitle>Pedidos</CardTitle>
                    {ficha.pedidos.length === 0 ? <p className="text-sm text-texto/70">Nenhum pedido ainda.</p> : (
                      <ul className="mt-1 space-y-1 text-sm">{ficha.pedidos.map((p) => (
                        <li key={p.protocolo}><b className="text-titulo">{p.protocolo}</b> · {p.status} · {moeda(p.valor)} em {p.prazo}x{p.parceiro ? ` · ${p.parceiro}` : ""}</li>))}</ul>)}
                  </div>
                  {ficha.esteira.length > 0 && (
                    <div>
                      <CardTitle>Na esteira</CardTitle>
                      <ul className="mt-1 space-y-1 text-sm">{ficha.esteira.map((it) => (
                        <li key={it.chave}><b className="text-titulo">{it.etapaNome ?? it.etapa}</b> · {it.banco} · {moeda(it.valor)}{it.responsavel ? ` · ${it.responsavel}` : ""}</li>))}</ul>
                    </div>)}
                  <div>
                    <CardTitle>Contratos ativos</CardTitle>
                    {ficha.contratos.length === 0 ? <p className="text-sm text-texto/70">Nenhum contrato lido ainda (vem do extrato).</p> : (
                      <ul className="mt-1 space-y-1 text-sm">{ficha.contratos.map((c, i) => (
                        <li key={i}><b className="text-titulo">{c.banco}</b> · {moeda(c.parcela)} · {c.pagas}/{c.prazo} pagas · saldo {moeda(c.saldo)}</li>))}</ul>)}
                  </div>
                  {ficha.beneficios.length > 0 && (
                    <div>
                      <CardTitle>Benefícios</CardTitle>
                      <ul className="mt-1 space-y-1 text-sm">{ficha.beneficios.map((b, i) => (
                        <li key={i}><b className="text-titulo">{b.especie}</b>{b.nbFinal ? ` · final ${b.nbFinal}` : ""} · margem livre {moeda(b.margemLivre)}{b.banco ? ` · recebe no ${b.banco}` : ""}</li>))}</ul>
                    </div>)}
                  <a href={`/equipe/mesa/?cpf=${ficha.cpf}`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-marca/40 bg-gelo px-3 text-sm font-semibold text-marca hover:border-marca"><ExternalLink className="h-4 w-4" /> Ver o status dos pedidos na Mesa</a>
                </Card>
                <Historico f={ficha} recarregar={lerFicha} />
              </div>
            ) : cpf ? <Card><p className="text-sm">Carregando a ficha…</p></Card> : null}
          </>)}
        </main>

        <aside className="space-y-4">
          <div id="mesa-tabelas-pedido" className="empty:hidden" />
          {ficha && ficha.cpf === cpf ? <ConversaMesa f={ficha} chave={card?.chave} card={card} /> : <Conversa c={card} />}
          {ficha && ficha.cpf === cpf && <><ToquesMesa f={ficha} /><CaixaPreta f={ficha} /></>}
          {card && card.ultimaDirecao === "IN" && card.semRespostaMin !== null && card.semRespostaMin >= minutos && (
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro"><Send className="h-4 w-4" /> Cliente esperando resposta há {tempo(card.semRespostaMin)}.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function passa(c: CardKanban, f: Filtro, minutos: number) {
  if (!f) return naEsteira(c);
  if (f === "SEM_RESPOSTA") return naEsteira(c) && c.semRespostaMin !== null && c.semRespostaMin >= minutos;
  return fase(c) === f;
}

/** Dias até o próximo 20/01 (aumento no reajuste libera a partir daí). */
function diasAte2001() {
  const h = new Date(); const alvo = new Date(h.getMonth() === 0 && h.getDate() < 20 ? h.getFullYear() : h.getFullYear() + 1, 0, 20);
  return Math.max(1, Math.ceil((alvo.getTime() - h.getTime()) / 864e5));
}

function confirmarSaida(c: CardKanban | undefined, para: string) {
  if (!c) return false;
  return window.confirm(para ? `Passar ${c.nome || "este lead"} para ${para}? Ele sai da sua esteira.` : `Soltar ${c.nome || "este lead"}? Ele sai da sua esteira e fica sem ninguém do time.`);
}
