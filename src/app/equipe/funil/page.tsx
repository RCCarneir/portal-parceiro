"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { AbasEquipe } from "@/components/abas-equipe";
import { Card, CardTitle } from "@/components/ui/card";
import { apiFunil, type EtapaPendente, type Funil, type Periodo } from "@/lib/funil";
import { cpfOculto, moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

const PERIODOS: [Periodo, string][] = [[1, "Hoje"], [7, "7 dias"], [30, "30 dias"]];
const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const horas = (h: number | null) => (h == null ? "—" : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 24 ? `${Math.round(h)} h` : `${Math.floor(h / 24)} d ${Math.round(h % 24)} h`);
const pct = (v: number | null) => (v == null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const fone = (t: string) => {
  const d = t.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 10 && /[6-9]/.test(d[2])) return `(${d.slice(0, 2)}) 9${d.slice(2, 6)}-${d.slice(6)}`;
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d;
};

function Numero({ rotulo, valor, sub }: { rotulo: string; valor: string | number; sub?: string }) {
  return (
    <Card className="p-3">
      <p className="text-xs font-medium text-texto/70">{rotulo}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-titulo">{valor}</p>
      {sub && <p className="text-xs text-texto/70">{sub}</p>}
    </Card>
  );
}

/** 1) Até onde as pessoas chegaram no período: barras de um tom só, cada etapa inclui quem passou dela. */
function Resumo({ f }: { f: Funil }) {
  const max = Math.max(1, f.resumo[0]?.total ?? 1);
  return (
    <Card className="space-y-3">
      <div>
        <CardTitle>Funil do período</CardTitle>
        <p className="text-xs text-texto/70">O que cada pessoa fez dentro do período, não a etapa em que está agora. Cada etapa é parte da de cima e a % compara com ela.</p>
      </div>
      <div className="space-y-2">
        {f.resumo.map((e) => (
          <div key={e.id} className="grid grid-cols-[minmax(8rem,14rem)_1fr_4.5rem] items-center gap-3 text-sm"
            title={`${e.nome}: ${e.total}${e.pctAnterior != null ? ` (${pct(e.pctAnterior)} da etapa anterior)` : ""}`}>
            <span className="truncate text-titulo">{e.nome}</span>
            <div className="h-6 rounded bg-gelo">
              <div className="flex h-6 items-center rounded-r bg-marca pl-2 text-xs font-semibold text-white" style={{ width: `${Math.max(2, (100 * e.total) / max)}%` }}>
                {e.total / max > 0.12 ? e.total.toLocaleString("pt-BR") : ""}
              </div>
            </div>
            <span className="text-right tabular-nums text-texto/80">
              {e.total / max <= 0.12 && <b className="mr-1 text-titulo">{e.total}</b>}{e.pctAnterior != null ? pct(e.pctAnterior) : ""}
            </span>
          </div>
        ))}
        {(f.aparte ?? []).map((e) => (
          <div key={e.id} className="grid grid-cols-[minmax(8rem,14rem)_1fr_4.5rem] items-center gap-3 border-t border-dashed border-borda pt-2 text-sm"
            title={`${e.nome}: ${e.total} (${pct(e.pct)} de quem teve movimento). Fica fora da sequência.`}>
            <span className="truncate text-titulo">{e.nome}</span>
            <div className="h-6 rounded bg-gelo"><div className="h-6 rounded-r bg-marca/50" style={{ width: `${Math.max(2, (100 * e.total) / max)}%` }} /></div>
            <span className="text-right tabular-nums text-texto/80"><b className="mr-1 text-titulo">{e.total}</b>{pct(e.pct)}</span>
          </div>
        ))}
        {!!f.aparte?.length && <p className="text-[11px] text-texto/60">As linhas tracejadas ficam fora da sequência e a % é sobre &quot;Com movimento&quot;: quem mandou documento sem a gente pedir, todos que viraram pedido no período (com ou sem extrato) e quem tem oferta (motor achou crédito ou viu oferta na LP).</p>}
      </div>
    </Card>
  );
}

/** 2) Onde estão agora: etapa atual x tempo parado. */
function Agora({ f }: { f: Funil }) {
  return (
    <Card className="space-y-3 overflow-x-auto">
      <div>
        <CardTitle>Onde estão agora</CardTitle>
        <p className="text-xs text-texto/70">Etapa atual de quem se mexeu no período e há quanto tempo está parado. {f.agora.campanha} saíram para campanha (sem resposta depois do último toque) e não entram aqui.</p>
      </div>
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="text-left text-xs text-texto/70">
          <th className="py-1 font-medium">Etapa</th><th className="text-right font-medium">Total</th><th className="text-right font-medium">Robô</th><th className="text-right font-medium">Time</th>
          {f.agora.faixas.map((x) => <th key={x.id} className="text-right font-medium">{x.nome}</th>)}
        </tr></thead>
        <tbody>
          {f.agora.colunas.map((c) => (
            <tr key={c.id} className="border-t border-borda tabular-nums">
              <td className="py-1.5 text-titulo">{c.nome}</td>
              <td className="text-right font-semibold text-titulo">{c.total}</td>
              <td className="text-right">{c.robo}</td><td className="text-right">{c.time}</td>
              {f.agora.faixas.map((x) => (
                <td key={x.id} className={cn("text-right", (x.id === "d3a7" || x.id === "mais7") && c[x.id] > 0 && "font-semibold text-alerta-texto")}>{c[x.id]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** 3) Extrato e Documentos: pendentes, toques que já levaram e a lista dos parados. */
function Pendentes({ titulo, e }: { titulo: string; e: EtapaPendente }) {
  const [todos, setTodos] = useState(false);
  const lista = todos ? e.parados : e.parados.slice(0, 8);
  return (
    <Card className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <CardTitle>{titulo}</CardTitle>
        <span className="text-2xl font-bold tabular-nums text-titulo">{e.pendentes}<span className="ml-1 text-xs font-normal text-texto/70">pendentes</span></span>
      </div>
      <div>
        <p className="mb-1 text-xs text-texto/70">Toques que cada um já levou desde que entrou na etapa</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          {(["0", "1", "2", "3+"] as const).map((k) => (
            <div key={k} className={cn("rounded-lg border px-2 py-1.5", k === "3+" && e.toques[k] > 0 ? "border-alerta-texto/40 bg-destaque-suave" : "border-borda bg-gelo")}>
              <p className="text-lg font-bold tabular-nums text-titulo">{e.toques[k]}</p>
              <p className="text-[11px] text-texto/70">{k === "1" ? "1 toque" : `${k} toques`}</p>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs text-texto/70">Mais parados primeiro</p>
        {lista.length === 0 && <p className="text-sm text-texto/70">Ninguém pendente.</p>}
        <ul className="divide-y divide-borda">
          {lista.map((p) => (
            <li key={p.chave} className="flex items-center gap-2 py-1.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-titulo">{p.nome || fone(p.telefone) || p.chave}</p>
                <p className="truncate text-xs text-texto/70">
                  {[p.cpf ? cpfOculto(p.cpf) : fone(p.telefone), p.canal, p.toques ? `${p.toques} toque${p.toques > 1 ? "s" : ""}, último ${p.ultimoToque} ${p.ultimoToqueEm ? hora(p.ultimoToqueEm) : ""}` : "sem toque",
                    p.posseTipo === "TIME" ? `com ${p.responsavel}` : ""].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className={cn("whitespace-nowrap text-xs tabular-nums", p.paradoH >= 48 ? "font-semibold text-alerta-texto" : "text-texto/80")}>parado {horas(p.paradoH)}</span>
              {p.cpf
                ? <a href={`/equipe/mesa/?cpf=${p.cpf}`} aria-label="Abrir ficha" title="Abrir ficha" className="rounded-lg p-1.5 text-marca hover:bg-gelo"><ExternalLink className="h-4 w-4" /></a>
                : <a href="/equipe/vendas/" aria-label="Ver no quadro de Vendas" title="Sem CPF ainda: ver no quadro de Vendas" className="rounded-lg p-1.5 text-texto/60 hover:bg-gelo"><ExternalLink className="h-4 w-4" /></a>}
            </li>
          ))}
        </ul>
        {e.parados.length > 8 && (
          <button type="button" onClick={() => setTodos(!todos)} className="mt-1 text-sm font-semibold text-marca">{todos ? "Mostrar menos" : `Ver todos (${e.parados.length})`}</button>
        )}
      </div>
    </Card>
  );
}

export default function FunilPage() {
  const [dias, setDias] = useState<Periodo>(7);
  const [f, setF] = useState<Funil | null>(null);
  const [falha, setFalha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const vez = useRef(0);
  const carregar = useCallback(async () => {
    const minha = ++vez.current;            // resposta de um período antigo que chega depois é descartada
    setCarregando(true); setFalha("");
    try { const r = await apiFunil.funil(dias); if (minha === vez.current) setF(r); }
    catch (e) { if (minha === vez.current) setFalha(e instanceof Error ? e.message : "Não foi possível carregar agora."); }
    finally { if (minha === vez.current) setCarregando(false); }
  }, [dias]);
  // trocou o período: limpa a tela na hora, para nunca mostrar números de outro período
  useEffect(() => { setF(null); }, [dias]);
  // Hoje: atualiza a cada 5 min com a aba na frente. 7 e 30 dias: conta do dia, sem atualização automática.
  // Enquanto o servidor calcula (aviso), tenta de novo a cada 30 s.
  useEffect(() => {
    carregar();
    const t = setInterval(() => { if (document.visibilityState === "visible" && dias === 1) carregar(); }, 300_000);
    return () => clearInterval(t);
  }, [carregar, dias]);
  useEffect(() => {
    if (!falha.includes("calculando")) return;
    const t = setTimeout(carregar, 30_000);
    return () => clearTimeout(t);
  }, [falha, carregar]);
  // o servidor devolveu a última conta e ainda está fazendo a nova: pede de novo em 20 s
  useEffect(() => {
    if (!f?.atualizando) return;
    const t = setTimeout(carregar, 20_000);
    return () => clearTimeout(t);
  }, [f, carregar]);
  const pedido = f?.aparte?.find((x) => x.id === "PEDIDO_TOTAL") ?? f?.resumo.find((x) => x.id === "PEDIDO");
  const mov = f?.resumo[0];

  return (
    <div className="min-h-dvh">
      <AbasEquipe area="Funil" />
      <main className="mx-auto max-w-6xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-xl border border-borda bg-white p-1 text-sm">
            {PERIODOS.map(([v, r]) => (
              <button key={v} type="button" onClick={() => setDias(v)}
                className={cn("rounded-lg px-3 py-1.5 font-semibold", dias === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>{r}</button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-texto/70">
            {f && (f.atualizando
              ? <span className="font-semibold text-amber-700">Atualizando… mostrando a conta de {hora(f.periodo.calculadoEm ?? f.periodo.agora)}</span>
              : <span>{f.periodo.dias === 1 ? "Ao vivo, atualizado" : "Conta do dia, calculada"} {hora(f.periodo.calculadoEm ?? f.periodo.agora)}</span>)}
            <button type="button" onClick={carregar} aria-label="Atualizar" className="rounded-lg p-2 hover:bg-gelo"><RefreshCw className={cn("h-4 w-4", carregando && "animate-spin")} /></button>
          </div>
        </div>
        {falha && <p className="rounded-xl border border-erro/40 bg-erro-suave p-3 text-sm text-erro">{falha}</p>}
        {!f && !falha && <p className="text-sm text-texto/70">Carregando…</p>}
        {f && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Numero rotulo="Entradas" valor={f.novos} sub="oportunidades criadas (mesma conta do Atlas)" />
              <Numero rotulo="Com movimento" valor={mov?.total ?? 0} sub={`escreveram, receberam toque ou mexeram na LP · ${pedido?.total ?? 0} pessoas viraram pedido`} />
              <Numero rotulo="Pedidos" valor={f.pedidos.qtd} sub={`${moeda(f.pedidos.valor)} · operações criadas, conta cada tentativa e reprovada (mesma conta do Atlas)`} />
              <Numero rotulo="Pagos" valor={f.pagos.qtd} sub={`${moeda(f.pagos.valor)} · esteira da Mesa`} />
            </div>
            <Resumo f={f} />
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-3 overflow-x-auto">
                <div><CardTitle>Pedidos feitos</CardTitle><p className="text-xs text-texto/70">Operações criadas no período, por status. Valor = valor escolhido.</p></div>
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 font-medium">Status</th><th className="text-right font-medium">Qtd</th><th className="text-right font-medium">Valor</th></tr></thead>
                  <tbody>{f.pedidos.porStatus.map((x) => (
                    <tr key={x.status} className="border-t border-borda tabular-nums"><td className="py-1.5 text-titulo">{x.status}</td><td className="text-right">{x.qtd}</td><td className="text-right">{moeda(x.valor)}</td></tr>))}
                    {!f.pedidos.porStatus.length && <tr><td colSpan={3} className="py-1.5 text-texto/70">Nenhum pedido no período.</td></tr>}
                  </tbody>
                </table>
              </Card>
              <Card className="space-y-3 overflow-x-auto">
                <div><CardTitle>Pagos</CardTitle><p className="text-xs text-texto/70">Contratos que chegaram em Pago no período (Panorama e motor), mais recentes primeiro.</p></div>
                <ul className="divide-y divide-borda text-sm">
                  {f.pagos.itens.slice(0, 12).map((x, i) => (
                    <li key={`${x.cpf}${i}`} className="flex items-center gap-2 py-1.5">
                      <div className="min-w-0 flex-1"><p className="truncate font-medium text-titulo">{x.nome || cpfOculto(x.cpf)}</p>
                        <p className="truncate text-xs text-texto/70">{[x.banco, x.tabela, x.responsavel, x.em ? hora(x.em) : ""].filter(Boolean).join(" · ")}</p></div>
                      <span className="whitespace-nowrap font-semibold tabular-nums text-titulo">{moeda(x.valor)}</span>
                    </li>))}
                  {!f.pagos.itens.length && <li className="py-1.5 text-texto/70">Nenhum pago no período.</li>}
                </ul>
              </Card>
            </div>
            <Agora f={f} />
            <div className="grid gap-4 lg:grid-cols-2">
              <Pendentes titulo="Extrato solicitado" e={f.extrato} />
              <Pendentes titulo="Documentos" e={f.documentos} />
            </div>
            <Card className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-4"><CardTitle>Do pedido do extrato até o cliente mandar</CardTitle></div>
              <div><p className="text-xs text-texto/70">Extratos pedidos no período</p><p className="text-xl font-bold tabular-nums text-titulo">{f.tempoAteMandar.pedidosNoPeriodo}</p></div>
              <div><p className="text-xs text-texto/70">Mandaram</p><p className="text-xl font-bold tabular-nums text-titulo">{f.tempoAteMandar.mandaram} <span className="text-sm font-normal">({pct(f.tempoAteMandar.pct)})</span></p></div>
              <div><p className="text-xs text-texto/70">Tempo médio</p><p className="text-xl font-bold tabular-nums text-titulo">{horas(f.tempoAteMandar.mediaH)}</p></div>
              <div><p className="text-xs text-texto/70">Metade mandou em até</p><p className="text-xl font-bold tabular-nums text-titulo">{horas(f.tempoAteMandar.medianaH)}</p></div>
            </Card>
            <Card className="space-y-3 overflow-x-auto">
              <div>
                <CardTitle>Toques da régua</CardTitle>
                <p className="text-xs text-texto/70">Disparos no período e quantos responderam em até 24 h (escreveram no WhatsApp ou mexeram na LP). Só conta resposta que chegou mais de 2 min depois do toque: a mensagem que o cliente já estava escrevendo não conta. &quot;Aguardando&quot; ainda está dentro das 24 h e fica fora da %.</p>
              </div>
              <table className="w-full min-w-[760px] text-sm">
                <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 font-medium">Toque</th><th className="text-right font-medium">Disparos</th>
                  <th className="text-right font-medium">Hoje</th><th className="text-right font-medium">Responderam em 24 h</th><th className="text-right font-medium">Aguardando</th><th className="text-right font-medium">% resposta</th>
                  <th className="text-right font-medium">Resultado</th><th className="text-right font-medium">Valor em jogo</th></tr></thead>
                {[f.reguas.filter((r) => r.fonte !== "rotina"), f.reguas.filter((r) => r.fonte === "rotina")].map((grupo, gi) => !!grupo.length && (
                  <tbody key={gi}>
                    {gi === 1 && <tr><td colSpan={8} className="pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-texto/70">Rotina diária (IN100, Mesa, segundo toque)</td></tr>}
                    {grupo.map((r) => (
                      <tr key={r.nome} className="border-t border-borda tabular-nums"><td className="py-1.5 text-titulo">{r.nome}</td><td className="text-right">{r.disparos}</td>
                        <td className="text-right">{r.hoje}</td><td className="text-right">{r.responderam24h}</td><td className="text-right">{r.aguardando}</td>
                        <td className="text-right font-semibold text-titulo">{pct(r.pct)}</td>
                        <td className="text-right">{r.resultadoNome ? <span title={r.resultadoNome}>{r.resultado ?? 0} <span className="text-xs text-texto/70">{r.resultadoNome}</span></span> : "—"}</td>
                        <td className="text-right">{r.valor != null ? moeda(r.valor) : "—"}</td></tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-3">
                <CardTitle>Robô x time</CardTitle>
                <div className="grid grid-cols-3 gap-2">
                  <div><p className="text-xs text-texto/70">Pedidos</p><p className="text-xl font-bold tabular-nums text-titulo">{f.roboTime.pedidos}</p></div>
                  <div><p className="text-xs text-texto/70">Só com o robô</p><p className="text-xl font-bold tabular-nums text-titulo">{f.roboTime.pedidosRobo}</p></div>
                  <div><p className="text-xs text-texto/70">Com o time</p><p className="text-xl font-bold tabular-nums text-titulo">{f.roboTime.pedidosTime}</p></div>
                </div>
                <div>
                  <p className="mb-1 text-xs text-texto/70">Com o time agora, por etapa</p>
                  <ul className="text-sm">{f.roboTime.comTimePorEtapa.filter((x) => x.total > 0).map((x) => (
                    <li key={x.id} className="flex justify-between border-t border-borda py-1 first:border-t-0"><span>{x.nome}</span><b className="tabular-nums text-titulo">{x.total}</b></li>))}
                    {f.roboTime.comTimePorEtapa.every((x) => !x.total) && <li className="text-texto/70">Ninguém com o time agora.</li>}</ul>
                </div>
                <div>
                  <p className="mb-1 text-xs text-texto/70">Esperando alguém do time assumir</p>
                  <ul className="text-sm">{f.roboTime.esperandoTime.map((x) => (
                    <li key={x.motivo} className="flex justify-between border-t border-borda py-1 first:border-t-0"><span>{x.motivo}</span><b className="tabular-nums text-titulo">{x.total}</b></li>))}
                    {!f.roboTime.esperandoTime.length && <li className="text-texto/70">Ninguém esperando.</li>}</ul>
                </div>
              </Card>
              {!!f.midia?.length && (
              <Card className="space-y-3 overflow-x-auto">
                <div><CardTitle>Mídia</CardTitle><p className="text-xs text-texto/70">Cada cliente conta uma vez. Quem tem marca do Google (gclid, gbraid, wbraid ou utm), mesmo de visita anterior, fica no Google e sai do WhatsApp. Sem custo de mídia por enquanto.</p></div>
                <table className="w-full min-w-[460px] text-sm">
                  <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 font-medium">Mídia</th><th className="text-right font-medium">Movimento</th>
                    <th className="text-right font-medium">Novos</th><th className="text-right font-medium">Responderam</th><th className="text-right font-medium">Extrato</th><th className="text-right font-medium">Pedido</th><th className="text-right font-medium">Conversão</th></tr></thead>
                  <tbody>{f.midia.map((o) => (
                    <tr key={o.midia} className="border-t border-borda tabular-nums"><td className="py-1.5"><span className="text-titulo">{o.midia}</span>
                      {o.detalhe.length > 0 && <span className="block text-[11px] text-texto/60">{o.detalhe.map((d) => `${d.regra} ${d.total}`).join(" · ")}</span>}</td>
                      <td className="text-right">{o.movimento}</td><td className="text-right">{o.novos}</td><td className="text-right">{o.responderam}</td><td className="text-right">{o.extrato}</td>
                      <td className="text-right font-semibold text-titulo">{o.pedido}</td>
                      <td className="text-right text-xs">{o.movimento ? `${((100 * o.pedido) / o.movimento).toFixed(1).replace(".", ",")}%` : "-"}</td></tr>
                  ))}</tbody>
                </table>
              </Card>)}
              <Card className="space-y-3 overflow-x-auto">
                <div><CardTitle>Origem</CardTitle><p className="text-xs text-texto/70">Por campanha (lote) e canal de quem se mexeu no período. Sem custo de mídia por enquanto.</p></div>
                <table className="w-full min-w-[460px] text-sm">
                  <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 font-medium">Canal</th><th className="text-right font-medium">Movimento</th>
                    <th className="text-right font-medium">Novos</th><th className="text-right font-medium">Responderam</th><th className="text-right font-medium">Extrato</th><th className="text-right font-medium">Pedido</th></tr></thead>
                  <tbody>{f.origem.map((o) => (
                    <tr key={o.canal} className="border-t border-borda tabular-nums"><td className="py-1.5"><span className="text-titulo">{o.canal}</span> <span className="text-xs text-texto/60">{o.tipo}</span></td>
                      <td className="text-right">{o.movimento}</td><td className="text-right">{o.novos}</td><td className="text-right">{o.responderam}</td><td className="text-right">{o.extrato}</td>
                      <td className="text-right font-semibold text-titulo">{o.pedido}</td></tr>
                  ))}</tbody>
                </table>
              </Card>
            </div>
            <Card className="space-y-3 overflow-x-auto">
              <div><CardTitle>Perfil x origem</CardTitle><p className="text-xs text-texto/70">Entradas do período pelo perfil do motor e pela origem, como no Atlas.</p></div>
              <table className="w-full min-w-[460px] text-sm">
                <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 font-medium">Perfil</th><th className="font-medium">Origem</th><th className="text-right font-medium">Entradas</th>
                  <th className="text-right font-medium">Com oferta</th><th className="text-right font-medium">Pedido</th></tr></thead>
                <tbody>{f.perfilOrigem.map((x) => (
                  <tr key={`${x.perfil}|${x.origem}`} className="border-t border-borda tabular-nums"><td className="py-1.5 text-titulo">{x.perfil}</td><td>{x.origem}</td>
                    <td className="text-right font-semibold text-titulo">{x.qtd}</td><td className="text-right">{x.oferta}</td><td className="text-right">{x.pedidos}</td></tr>))}
                </tbody>
              </table>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
