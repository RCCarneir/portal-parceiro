"use client";
import { useEffect, useMemo, useState } from "react";
import { Clock, ExternalLink, MessageCircle, Plus, RefreshCw, UserPlus, X } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { apiVendas, type FilaVendas, type ItemVenda } from "@/lib/vendas";
import type { EventoFicha } from "@/lib/mesa";
import { cpfValido, mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";

const espera = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : h < 24 ? `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min` : `${Math.floor(h / 24)} d ${Math.floor(h % 24)} h`);
const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const COR: Record<number, string> = { 0: "bg-erro-suave text-erro", 1: "bg-destaque-suave text-alerta-texto", 2: "bg-destaque-suave text-alerta-texto",
  3: "bg-sucesso-suave text-sucesso-texto", 4: "bg-gelo text-marca" };
const POSSE: Record<string, string> = { HUMANO: "com pessoa", CHATFLOW: "no chatflow", ATLAS: "com a LLM" };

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

function Detalhe({ it, novo }: { it: ItemVenda; novo: () => void }) {
  const [conv, setConv] = useState<EventoFicha[]>();
  useEffect(() => { setConv(undefined); apiVendas.conversa(it.chave).then(setConv).catch(() => setConv([])); }, [it.chave]);
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xl font-bold text-titulo">{it.nome || "Sem nome"}</p>
            <p className="text-sm">{it.cpf ? `CPF ${mascaraCpf(it.cpf)}` : "CPF ainda não informado"} · tel. final {it.chave.slice(-4)} · {it.canal}</p>
          </div>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", COR[it.prioridade] ?? "bg-bloco text-titulo")}>{it.capturaRotulo}</span>
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p><span className="text-texto/70">Produto:</span> <b className="text-titulo">{it.produto || "-"}</b></p>
          <p><span className="text-texto/70">Valor desejado:</span> <b className="text-titulo">{it.valorDesejado ? moeda(it.valorDesejado) : "-"}</b></p>
          <p><span className="text-texto/70">Conversa:</span> <b className="text-titulo">{POSSE[it.posse] ?? (it.posse || "-")}</b></p>
          <p><span className="text-texto/70">Esperando há:</span> <b className="text-erro">{espera(it.esperaH)}</b></p>
          {it.ultimaPergunta && <p className="sm:col-span-2"><span className="text-texto/70">Última pergunta do atendimento:</span> {it.ultimaPergunta}</p>}
          {it.naEsteira && <p className="sm:col-span-2 rounded-lg bg-gelo p-2"><b className="text-marca">Já tem contrato na esteira ({it.naEsteira}).</b> Combine com o back office antes de ofertar.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {it.cpf && <a href={`/equipe/mesa/?cpf=${it.cpf}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><ExternalLink className="h-4 w-4" /> Abrir ficha</a>}
          <button type="button" onClick={novo} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-marca px-3 text-sm font-semibold text-white hover:opacity-90"><Plus className="h-4 w-4" /> Simular para este cliente</button>
        </div>
        <p className="text-xs text-texto/70">Fase 1: a resposta ao cliente continua na Lansip. Esta tela mostra quem atender primeiro.</p>
      </Card>
      <Card className="space-y-2">
        <CardTitle>Conversa</CardTitle>
        {!conv ? <p className="text-sm">Carregando…</p> : conv.length === 0 ? <p className="text-sm text-texto/70">Sem mensagens.</p> : (
          <ol className="space-y-2">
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

export default function Vendas() {
  const [fila, setFila] = useState<FilaVendas>();
  const [falha, setFalha] = useState("");
  const [sel, setSel] = useState<string>();
  const [filtro, setFiltro] = useState("");
  const [canal, setCanal] = useState("");
  const [novo, setNovo] = useState<{ cpf?: string; telefone?: string }>();
  const carregar = () => apiVendas.fila().then((f) => { setFila(f); setFalha(""); }).catch((e) => setFalha(e.message));
  useEffect(() => { carregar(); const t = setInterval(carregar, 60_000); return () => clearInterval(t); }, []);
  const grupos = useMemo(() => {
    const m = new Map<string, { rotulo: string; prio: number; n: number }>();
    for (const it of fila?.itens ?? []) {
      const k = it.captura ?? "SEM";
      const g = m.get(k) ?? { rotulo: it.capturaRotulo, prio: it.prioridade, n: 0 };
      g.n++; m.set(k, g);
    }
    return [...m.entries()].sort((a, b) => a[1].prio - b[1].prio);
  }, [fila]);
  const canais = useMemo(() => [...new Set((fila?.itens ?? []).map((x) => x.canal))].sort(), [fila]);
  const lista = (fila?.itens ?? []).filter((x) => (!filtro || (x.captura ?? "SEM") === filtro) && (!canal || x.canal === canal));
  const it = fila?.itens.find((x) => x.chave === sel);
  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Vendas" />
      <div className="flex flex-wrap items-center gap-2 border-b border-borda bg-white px-4 py-2">
        <button type="button" onClick={() => setFiltro("")} className={cn("rounded-full px-3 py-1 text-xs font-semibold", !filtro ? "bg-marca text-white" : "bg-bloco text-titulo")}>
          Todos · {fila?.itens.length ?? 0}</button>
        {grupos.map(([k, g]) => (
          <button key={k} type="button" onClick={() => setFiltro(k)} className={cn("rounded-full px-3 py-1 text-xs font-semibold", filtro === k ? "bg-marca text-white" : COR[g.prio] ?? "bg-bloco text-titulo")}>
            {g.rotulo} · {g.n}</button>
        ))}
        <select value={canal} onChange={(e) => setCanal(e.target.value)} className="ml-auto h-9 rounded-xl border border-borda bg-white px-2 text-sm">
          <option value="">Todos os números</option>{canais.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <Button variante="secundario" className="h-9 text-sm" onClick={carregar}><RefreshCw className="h-4 w-4" /> Atualizar</Button>
        <Button className="h-9 text-sm" onClick={() => setNovo({})}><UserPlus className="h-4 w-4" /> Novo atendimento</Button>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[420px_minmax(0,1fr)]">
        <aside className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-titulo">Sem resposta há mais de {fila?.minutos ?? 30} min · {lista.length}</p>
          {falha && <p className="text-sm text-erro">{falha}</p>}
          {fila && lista.length === 0 && <p className="text-sm text-texto/70">Ninguém esperando resposta agora.</p>}
          {lista.map((x) => (
            <button key={x.chave} type="button" onClick={() => setSel(x.chave)}
              className={cn("block w-full rounded-xl border bg-white p-3 text-left", sel === x.chave ? "border-marca ring-2 ring-marca/20" : "border-borda")}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold leading-tight text-titulo">{x.nome || `Tel. final ${x.chave.slice(-4)}`}</p>
                <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-bold", x.esperaH >= 2 ? "text-erro" : "text-titulo")}><Clock className="h-3.5 w-3.5" /> {espera(x.esperaH)}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm"><MessageCircle className="mr-1 inline h-3.5 w-3.5 text-marca" />{x.ultima}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className={cn("rounded-full px-2 py-0.5 font-semibold", COR[x.prioridade] ?? "bg-bloco text-titulo")}>{x.capturaRotulo}</span>
                {x.valorDesejado ? <span className="font-semibold text-titulo">{moeda(x.valorDesejado)}</span> : null}
                {x.naEsteira && <span className="rounded-full bg-gelo px-2 py-0.5 font-semibold text-marca">Esteira: {x.naEsteira}</span>}
                <span className="text-texto/60">{x.canal}</span>
              </div>
            </button>
          ))}
        </aside>
        <main className="min-w-0">
          {it ? <Detalhe it={it} novo={() => setNovo({ cpf: it.cpf, telefone: it.chave })} />
            : <Card><p className="text-sm">Escolha uma conversa na fila. Primeiro vêm quem pediu atendimento humano e quem está perto de fechar; dentro de cada grupo, quem espera há mais tempo.</p></Card>}
        </main>
      </div>
      {novo && <NovoAtendimento inicial={novo} fechar={() => setNovo(undefined)} />}
    </div>
  );
}
