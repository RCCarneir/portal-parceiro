"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Banknote, CalendarDays, Camera, Check, ChevronLeft, ChevronRight, Clock, Copy, ExternalLink, EyeOff, FileText, IdCard, Layers, ListTodo, Loader2, MessageCircle, Phone, Plus, Search, ShieldAlert, Upload, Video, X, XCircle } from "lucide-react";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { minhasAbas, type Aba } from "@/lib/acessos";
import { apiMesa, FINAIS, FORA, NOME_ETAPA, proximas, salaVideo, SETORES, TIPOS_TAREFA, urlDocumentoMesa, type DadosDigitacao, type GrupoCampos, type Esteira, type Etapa, type Ficha, type Financeiro, type Gestao, type OrigemReversao, type ItemEsteira, type Setor, type Tarefa, type TipoTarefa } from "@/lib/mesa";
import { TAMANHO_MAXIMO } from "@/lib/api";
import Link from "next/link";
import { mascaraCpf, moeda, soDigitos } from "@/lib/formato";
import { cn } from "@/lib/utils";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** "parado há": 5 h, 2 d 3 h */
const parado = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : h < 24 ? `${Math.floor(h)} h` : `${Math.floor(h / 24)} d ${Math.floor(h % 24)} h`);

/** Aba Gestão (supervisor e gestor): quadro etapa x responsável, fluxo do dia e da semana, mais parados e pago. */
function VisaoGestao({ g, abrirFila, abrirFicha }: { g?: Gestao; abrirFila: (et: Etapa, resp?: string) => void; abrirFicha: (cpf: string) => void }) {
  if (!g) return <Card><p className="text-sm">Carregando a visão de gestão…</p></Card>;
  const cel = "px-2 py-1.5 text-center";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([["Pago hoje", g.pago.hojeQtd, g.pago.hojeValor], ["Pago no mês", g.pago.mesQtd, g.pago.mesValor],
          ["Em andamento", g.quadro.reduce((s, q) => s + q.total, 0), null], ["Parados acima do prazo", g.quadro.reduce((s, q) => s + q.atrasados, 0), null]] as const).map(([r, n, v]) => (
          <Card key={r} className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">{r}</p>
            <p className={cn("text-3xl font-bold", r.startsWith("Parados") && n > 0 ? "text-erro" : "text-titulo")}>{n}</p>
            {v != null && <p className="text-sm">{moeda(v)}</p>}
          </Card>
        ))}
      </div>
      <Card className="space-y-2">
        <CardTitle>Quem está com o quê</CardTitle>
        <p className="text-xs text-texto/70">Total na etapa e, em vermelho, os parados acima do prazo. Clique para abrir a fila.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-texto/70"><th className="py-1 pr-2">Responsável</th>
              {g.etapas.map((e) => <th key={e.id} className="px-2 text-center font-semibold">{e.nome}</th>)}<th className="px-2 text-center">Total</th></tr></thead>
            <tbody>
              {g.quadro.map((q) => (
                <tr key={q.responsavel} className="border-t border-borda">
                  <td className="whitespace-nowrap py-1.5 pr-2 font-semibold text-titulo">{q.responsavel}</td>
                  {g.etapas.map((e) => {
                    const c = q.etapas[e.id];
                    return (
                      <td key={e.id} className={cel}>
                        {c ? <button type="button" onClick={() => abrirFila(e.id, q.responsavel)} className="rounded-md px-1.5 py-0.5 hover:bg-gelo">
                          <b className="text-titulo">{c.total}</b>{c.atrasados ? <span className="ml-1 text-xs font-bold text-erro">{c.atrasados}</span> : null}
                        </button> : <span className="text-texto/30">·</span>}
                      </td>
                    );
                  })}
                  <td className={cel}><b>{q.total}</b>{q.atrasados ? <span className="ml-1 text-xs font-bold text-erro">{q.atrasados}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="space-y-2">
          <CardTitle>Fluxo por etapa</CardTitle>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-texto/70"><th className="py-1">Etapa</th><th className="text-center">Entraram hoje / 7 dias</th><th className="text-center">Saíram hoje / 7 dias</th><th className="text-right">Tempo médio</th></tr></thead>
            <tbody>
              {g.fluxo.map((f) => (
                <tr key={f.id} className="border-t border-borda">
                  <td className="py-1.5"><button type="button" onClick={() => abrirFila(f.id)} className="font-semibold text-titulo hover:underline">{f.nome}</button></td>
                  <td className="text-center">{f.entraramHoje} / {f.entraramSemana}</td>
                  <td className="text-center">{f.sairamHoje} / {f.sairamSemana}</td>
                  <td className="text-right">{f.tempoMedioH != null ? parado(f.tempoMedioH) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="space-y-2">
          <CardTitle>Mais parados</CardTitle>
          {g.maisParados.map((it) => (
            <button key={it.chave} type="button" onClick={() => abrirFicha(it.cpf)} className="flex w-full items-center gap-2 border-t border-borda py-1.5 text-left text-sm first:border-t-0">
              <span className="rounded-full bg-marca px-2 py-0.5 text-[11px] font-semibold text-white">{it.etapaNome ?? it.etapa}</span>
              <b className="min-w-0 truncate text-titulo">{it.nome}</b>
              <span className="truncate text-texto/70">{it.responsavel}</span>
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-bold text-erro"><Clock className="h-3.5 w-3.5" /> {parado(it.horas)}</span>
            </button>
          ))}
        </Card>
      </div>
    </div>
  );
}

/** Topo da Mesa: uma coluna por etapa da esteira, com total e parados acima do prazo. */
function EsteiraTopo({ e, ativa, escolher }: { e?: Esteira; ativa?: Etapa; escolher: (et: Etapa) => void }) {
  if (!e) return <div className="px-4 pb-2 text-sm text-texto/70">Carregando a esteira…</div>;
  return (
    <div className="flex items-stretch gap-1.5 overflow-x-auto px-4 pb-3">
      {e.etapas.map((x, i) => {
        const fim = FORA.includes(x.id);
        return (
          <div key={x.id} className="flex items-stretch gap-1.5">
            {fim && !FORA.includes(e.etapas[i - 1]?.id) && <span className="mx-1 w-px self-stretch bg-borda" aria-hidden />}
            <button type="button" onClick={() => escolher(x.id)} title={x.id === "AUMENTO" ? "Margem complementar retida: sem prazo vermelho até a previsão" : x.id === "TEIMOSINHA" ? "Espera a liberação (91 dias do DDB): sem prazo vermelho até a previsão" : x.prazoDiasUteis ? `Prazo da etapa: ${x.prazoDiasUteis} ${x.prazoDiasUteis === 1 ? "dia útil" : "dias úteis"}` : x.prazoH ? `Prazo da etapa: ${x.prazoH} h` : x.id === "REVISAR" ? "Mais de 90 dias sem movimento: confirme o status" : "Últimos 30 dias"}
              className={cn("min-w-[96px] rounded-xl border px-2 py-1.5 text-left",
                ativa === x.id ? "border-marca bg-marca text-white" : fim ? "border-borda bg-bloco text-titulo hover:border-marca/40"
                  : x.id === "VALIDACAO" && (e.pedidosSemDono ?? 0) > 0 ? "border-destaque bg-destaque-suave text-titulo ring-2 ring-destaque/40" : "border-borda bg-white text-titulo hover:border-marca/40")}>
              <span className="block whitespace-nowrap text-[11px] font-semibold leading-tight">{x.nome}</span>
              <span className="flex items-baseline gap-1.5">
                <b className="text-xl leading-tight">{x.total}</b>
                {x.atrasados > 0 && <span className={cn("whitespace-nowrap rounded-full px-1.5 text-[11px] font-bold", ativa === x.id ? "bg-white text-erro" : "bg-erro-suave text-erro")}>{x.atrasados} {x.atrasados === 1 ? "parado" : "parados"}</span>}
                {x.id === "VALIDACAO" && (e.pedidosSemDono ?? 0) > 0 && <span className={cn("whitespace-nowrap rounded-full px-1.5 text-[11px] font-bold", ativa === x.id ? "bg-white text-marca" : "bg-marca text-white")}>{e.pedidosSemDono} sem dono</span>}
                {FINAIS.includes(x.id) && <span className={cn("text-[10px]", ativa === x.id ? "text-white/80" : "text-texto/60")}>30 dias</span>}
              </span>
              {((x.semDesbloqueio ?? 0) > 0 || (x.semAnuencia ?? 0) > 0) && (
                <span className="mt-0.5 flex gap-1" title="Contratos desta etapa sem a marcação">
                  {(x.semDesbloqueio ?? 0) > 0 && <span className={cn("whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold", ativa === x.id ? "bg-white text-alerta-texto" : "bg-destaque-suave text-alerta-texto")}>{x.semDesbloqueio} sem desbloqueio</span>}
                  {(x.semAnuencia ?? 0) > 0 && <span className={cn("whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold", ativa === x.id ? "bg-white text-alerta-texto" : "bg-destaque-suave text-alerta-texto")}>{x.semAnuencia} sem anuência</span>}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Fila da etapa: o mais parado primeiro (nas finais, o mais recente). */
function FilaEtapa({ e, aberta, abrir, respInicial = "", pegar }: { e: Esteira; aberta?: string; abrir: (it: ItemEsteira) => void; respInicial?: string; pegar?: (it: ItemEsteira, soltar: boolean) => void }) {
  const [resp, setResp] = useState(respInicial);
  const [soParados, setSoParados] = useState(false);
  useEffect(() => { setResp(respInicial); setSoParados(false); }, [e.etapa, respInicial]);
  const nomes = useMemo(() => [...new Set(e.fila.map((x) => x.responsavel).filter(Boolean))].sort(), [e]);
  const lista = e.fila.filter((x) => (!resp || x.responsavel === resp) && (!soParados || x.atrasado))
    .sort((a, b) => (e.etapa === "VALIDACAO" ? Number(!!a.responsavel) - Number(!!b.responsavel) : 0));
  const et = e.etapas.find((x) => x.id === e.etapa);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-titulo">{et?.nome} · {lista.length}</p>
        {et?.prazoDiasUteis ? <p className="text-[11px] text-texto/70">prazo {et.prazoDiasUteis} {et.prazoDiasUteis === 1 ? "dia útil" : "dias úteis"}</p>
          : et?.prazoH ? <p className="text-[11px] text-texto/70">prazo {et.prazoH} h</p> : null}
      </div>
      <div className="flex gap-2">
        <select value={resp} onChange={(ev) => setResp(ev.target.value)} className="h-9 min-w-0 flex-1 rounded-xl border border-borda bg-white px-2 text-sm">
          <option value="">Todos os responsáveis</option>
          {nomes.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        {!FORA.includes(e.etapa) && (
          <label className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-titulo">
            <input type="checkbox" className="h-4 w-4 accent-marca" checked={soParados} onChange={(ev) => setSoParados(ev.target.checked)} /> Só parados
          </label>
        )}
      </div>
      {lista.length === 0 && <p className="text-sm text-texto/70">Nada nesta etapa.</p>}
      {lista.slice(0, 300).map((it) => (
        <button key={it.chave} type="button" onClick={() => abrir(it)}
          className={cn("block w-full rounded-xl border bg-white p-3 text-left", aberta === it.cpf ? "border-marca ring-2 ring-marca/20" : it.atrasado ? "border-erro/50" : "border-borda")}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold leading-tight text-titulo">{it.nome || mascaraCpf(it.cpf)}</p>
            <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-bold", it.atrasado ? "text-erro" : "text-titulo")}>
              <Clock className="h-3.5 w-3.5" /> {it.diasUteis != null ? `${it.diasUteis} ${it.diasUteis === 1 ? "dia útil" : "dias úteis"}` : parado(it.horas)}
            </span>
          </div>
          <p className="mt-0.5 text-sm">{[it.banco, it.tabela].filter(Boolean).join(" · ") || "Banco não informado"}{it.valor ? ` · ${moeda(it.valor)}` : ""}</p>
          {it.resumo && <p className="mt-0.5 text-xs font-semibold text-marca">{it.resumo}</p>}
          <p className="mt-1 text-[11px] text-texto/70">{it.status}{it.responsavel ? ` · ${it.responsavel}` : ""}{it.origem === "MOTOR" ? " · motor" : ""}{it.marcadoPor ? ` · por ${it.marcadoPor}` : ""}</p>
          {it.alerta && <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-destaque-suave px-2 py-0.5 text-[11px] font-semibold text-alerta-texto"><AlertTriangle className="h-3 w-3" /> {it.alerta}</p>}
          {it.semPrevisao && <p className="mt-1 text-[11px] font-semibold text-alerta-texto">{it.etapa === "AUMENTO" ? "Retido: libera a partir de 20/01" : "Sem previsão: coloque a data de liberação (DDB + 91 dias)"}</p>}
          {it.previsao && (
            <p className={cn("mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", it.previsaoAviso ? "bg-destaque-suave text-alerta-texto" : "bg-gelo text-marca")}>
              <CalendarDays className="h-3 w-3" /> {it.previsaoAviso ?? `Libera em ${dmy(it.previsao)}`}
            </p>
          )}
          {it.rotinaConferir && !it.rotinaCobrar && it.rotina && (
            <p className="mt-1 text-[11px] font-semibold text-alerta-texto">Falta: {[it.rotina.desbloqueado === false && "desbloqueio", it.rotina.anuencia === false && "anuência"].filter(Boolean).join(" e ")}</p>
          )}
          {it.rotinaCobrar && it.rotina && (
            <p className="mt-1 text-[11px] font-semibold text-erro">Cobrar (passou de 1 dia): {[it.rotina.desbloqueado === false && "benefício desbloqueado", it.rotina.anuencia === false && "anuência"].filter(Boolean).join(" e ")}</p>
          )}
          {e.etapa === "VALIDACAO" && pegar && (
            <span className="mt-2 flex items-center gap-2">
              {!it.responsavel ? <span role="button" tabIndex={0} onClick={(ev) => { ev.stopPropagation(); pegar(it, false); }} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.stopPropagation(); pegar(it, false); } }}
                  className="rounded-lg bg-marca px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90">Pegar</span>
                : <span className="text-[11px] font-semibold text-titulo">Com {it.responsavel}</span>}
              {it.pegoNaMesa && <span role="button" tabIndex={0} onClick={(ev) => { ev.stopPropagation(); pegar(it, true); }} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.stopPropagation(); pegar(it, true); } }}
                className="text-[11px] font-semibold text-marca hover:underline">Soltar</span>}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Reversão (16/12): mesmo assessor e estabelecimento do contrato original; motivo e anotação obrigatórios. */
function ReversaoDialog({ f, it, fechar, recarregar }: { f: Ficha; it: ItemEsteira; fechar: () => void; recarregar: () => void }) {
  const contrato = it.contrato || it.chave;
  const [o, setO] = useState<OrigemReversao>();
  const [motivo, setMotivo] = useState("");
  const [texto, setTexto] = useState("");
  useEffect(() => { apiMesa.origemReversao(f.cpf, contrato).then(setO).catch(() => setO({ motivos: {} })); }, [f.cpf, contrato]);
  const pronto = !!motivo && texto.trim().length >= 10;
  async function seguir() {
    const rotulo = o?.motivos[motivo] ?? motivo;
    localStorage.setItem("mesa:reversao", JSON.stringify({ cpf: f.cpf, contrato, motivo, nota: texto.trim(), rotulo, em: Date.now() }));
    await apiMesa.registrar(f.cpf, "NOTA", `Reversão do contrato ${contrato} (${rotulo}): ${texto.trim()}`).catch(() => undefined);
    window.open(`/parceiro/simular/?cpf=${f.cpf}`, "_blank", "noopener");
    recarregar(); fechar();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-label="Pedido de reversão">
      <div className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-5">
        <div className="flex items-center justify-between"><CardTitle>Pedido de reversão</CardTitle>
          <button type="button" aria-label="Fechar" onClick={fechar} className="rounded-lg p-1.5 hover:bg-gelo"><X className="h-5 w-5" /></button></div>
        <p className="text-sm">Contrato <b className="text-titulo">{contrato}</b>{it.banco ? ` · ${it.banco}` : ""}{it.valor ? ` · ${moeda(it.valor)}` : ""}</p>
        <p className="rounded-lg bg-bloco p-2.5 text-sm">
          {!o ? "Buscando quem emitiu o contrato…" : o.assessor || o.estabelecimento
            ? <>Sai com o mesmo assessor e estabelecimento: <b className="text-titulo">{o.assessor || "-"}</b> · <b className="text-titulo">{o.estabelecimento || "-"}</b></>
            : "Não achei o assessor do contrato no Panorama. O pedido sai marcado como reversão; confira o assessor na digitação."}
        </p>
        <label className="block space-y-1 text-sm font-medium text-titulo">Motivo da reversão
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-borda bg-white px-2 text-sm font-normal">
            <option value="">Escolha</option>
            {Object.entries(o?.motivos ?? {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-sm font-medium text-titulo">Anotação (obrigatória)
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder="O que travou e o que muda neste pedido"
            className="mt-1 w-full rounded-xl border border-borda p-2.5 text-sm font-normal" />
        </label>
        <div className="flex justify-end gap-2">
          <Button variante="secundario" className="h-10 text-sm" onClick={fechar}>Cancelar</Button>
          <Button className="h-10 text-sm" disabled={!pronto} onClick={seguir}>Continuar para a simulação</Button>
        </div>
      </div>
    </div>
  );
}

const TIPOS_DOC: [string, string][] = [["EXTRATO", "Extrato do benefício"], ["RG", "RG"], ["CIN", "CIN"], ["CNH", "CNH"],
  ["CARTAO_BENEFICIO", "Cartão do benefício"], ["SELFIE", "Selfie com documento"]];

/** Webcam do computador (no celular o "Capturar" abre a câmera do aparelho). */
function Webcam({ aoCapturar, fechar }: { aoCapturar: (f: File) => void; fechar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let fluxo: MediaStream | undefined;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } } })
      .then((s) => { fluxo = s; if (video.current) { video.current.srcObject = s; video.current.play(); } })
      .catch(() => setErro("Não consegui abrir a câmera. Libere a câmera no navegador ou use Anexar arquivo."));
    return () => fluxo?.getTracks().forEach((t) => t.stop());
  }, []);
  function fotografar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) aoCapturar(new File([b], `captura-${Date.now()}.jpg`, { type: "image/jpeg" })); }, "image/jpeg", 0.9);
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-label="Capturar documento">
      <div className="w-full max-w-2xl space-y-3 rounded-2xl bg-white p-4">
        <div className="flex items-center justify-between"><CardTitle>Capturar documento</CardTitle>
          <button type="button" aria-label="Fechar" onClick={fechar} className="rounded-lg p-1.5 hover:bg-gelo"><X className="h-5 w-5" /></button></div>
        {erro ? <p className="text-sm text-erro">{erro}</p> : <video ref={video} playsInline muted className="aspect-video w-full rounded-xl bg-black object-contain" />}
        <p className="text-xs text-texto/70">Documento inteiro no quadro, sem reflexo, com os dados legíveis.</p>
        <div className="flex justify-end gap-2">
          <Button variante="secundario" className="h-10 text-sm" onClick={fechar}>Cancelar</Button>
          <Button className="h-10 text-sm" disabled={!!erro} onClick={fotografar}><Camera className="h-4 w-4" /> Fotografar</Button>
        </div>
      </div>
    </div>
  );
}

/** Grupos de campos com copiar em um clique (dados cadastrais e propostas do pedido). */
function Grupos({ grupos }: { grupos: GrupoCampos[] }) {
  const [copiado, setCopiado] = useState("");
  function copiar(ch: string, valor: string) {
    navigator.clipboard?.writeText(valor).then(() => { setCopiado(ch); setTimeout(() => setCopiado((c) => (c === ch ? "" : c)), 1500); }).catch(() => undefined);
  }
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {grupos.map((g) => (
        <div key={g.titulo} className="rounded-lg border border-borda bg-white p-2">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-titulo">{g.titulo}</p>
          {g.campos.map((c) => {
            const ch = `${g.titulo}|${c.rotulo}`;
            return (
              <div key={ch} className="flex items-center gap-2 py-0.5 text-sm">
                <span className="w-32 shrink-0 text-xs text-texto/70">{c.rotulo}</span>
                <span className="min-w-0 flex-1 break-words font-semibold text-titulo">{c.valor}</span>
                <button type="button" onClick={() => copiar(ch, c.valor)} title="Copiar" aria-label={`Copiar ${c.rotulo}`}
                  className={cn("inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-1.5 text-xs font-semibold",
                    copiado === ch ? "border-sucesso-texto/40 bg-sucesso-suave text-sucesso-texto" : "border-borda bg-white text-marca hover:border-marca/40")}>
                  {copiado === ch ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copiado === ch ? "Copiado" : ""}
                </button>
              </div>
            );
          })}
          {g.linhas && g.linhas.length > 0 && (
            <div className="mt-1.5 space-y-1">
              {g.linhas.map((l) => (
                <div key={l.titulo} className="rounded-md border border-borda bg-bloco/40 px-2 py-1.5">
                  <p className="text-xs font-bold text-titulo">{l.titulo}</p>
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {l.campos.map((c) => {
                      const ch = `${g.titulo}|${l.titulo}|${c.rotulo}`;
                      return (
                        <button key={ch} type="button" onClick={() => copiar(ch, c.valor)} title={`Copiar ${c.rotulo}`}
                          className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs",
                            copiado === ch ? "border-sucesso-texto/40 bg-sucesso-suave text-sucesso-texto" : "border-borda bg-white hover:border-marca/40")}>
                          <span className="text-texto/70">{c.rotulo}</span> <b className="text-titulo">{c.valor}</b>
                          {copiado === ch ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 text-marca" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Dados cadastrais (19/12): atalho ao lado do nome; abre só no clique e cada abertura fica registrada. Copiar em um clique. */
function DadosFicha({ cpf, fechar }: { cpf: string; fechar: () => void }) {
  const [dados, setDados] = useState<DadosDigitacao>();
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setDados(undefined); setErro("");
    apiMesa.dados(cpf).then((d) => { if (vivo) setDados(d); }).catch(() => { if (vivo) setErro("Não foi possível abrir os dados agora."); });
    return () => { vivo = false; };
  }, [cpf]);
  return (
    <div className="space-y-2 rounded-xl border border-marca/30 bg-gelo/40 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-titulo">Dados cadastrais</p>
        <button type="button" onClick={fechar} className="inline-flex items-center gap-1 text-xs font-semibold text-marca hover:underline"><EyeOff className="h-3.5 w-3.5" /> Esconder</button>
      </div>
      {erro && <p className="text-sm text-erro">{erro}</p>}
      {!dados && !erro && <p className="flex items-center gap-2 text-sm text-texto/70"><Loader2 className="h-4 w-4 animate-spin" /> Abrindo…</p>}
      {dados && dados.faltam && dados.faltam.length > 0 && (
        <p className="rounded-lg border border-destaque/50 bg-destaque-suave px-2.5 py-1.5 text-sm font-semibold text-alerta-texto">
          Pedir ao cliente: {dados.faltam.join(", ")}</p>
      )}
      {dados && (dados.grupos.length === 0 ? <p className="text-sm text-texto/70">O motor ainda não tem dados cadastrais deste cliente.</p> : <Grupos grupos={dados.grupos} />)}
      <p className="text-[11px] text-texto/60">Esta abertura ficou registrada no histórico do cliente.</p>
    </div>
  );
}

/** Documentos do cliente: o que já está no cofre + anexar arquivo ou capturar pela câmera. */
function DocumentosFicha({ f, recarregar }: { f: Ficha; recarregar: () => void }) {
  const [tipo, setTipo] = useState("RG");
  const [arquivo, setArquivo] = useState<File>();
  const [camera, setCamera] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string }>();
  const toque = useRef<HTMLInputElement>(null);
  function capturar() {
    if (window.matchMedia("(pointer: coarse)").matches) toque.current?.click();
    else setCamera(true);
  }
  async function enviar() {
    if (!arquivo) return;
    if (arquivo.size > TAMANHO_MAXIMO) { setMsg({ ok: false, texto: "Arquivo maior que 10 MB." }); return; }
    setEnviando(true); setMsg(undefined);
    try {
      const r = await apiMesa.anexar(f.cpf, tipo, [{ campo: "file_unico", arquivo }]);
      setMsg(r.ok ? { ok: true, texto: "Documento anexado. A leitura automática roda em seguida." } : { ok: false, texto: r.mensagem || "O documento não foi aceito." });
      if (r.ok) { setArquivo(undefined); recarregar(); }
    } catch (e) {
      setMsg({ ok: false, texto: e instanceof Error ? e.message : "Não foi possível anexar agora." });
    } finally { setEnviando(false); }
  }
  return (
    <Card className="space-y-3">
      <CardTitle>Documentos</CardTitle>
      {f.documentos.length === 0 ? <p className="text-sm text-texto/70">Nenhum documento no cofre para este CPF.</p> : (
        <ul className="space-y-1">
          {f.documentos.map((d, i) => (
            <li key={i} className="flex items-center gap-2 text-sm"><FileText className="h-4 w-4 shrink-0 text-marca" />
              <b className="text-titulo">{d.tipo}</b> · {d.status.toLowerCase()}{d.leitura ? ` · leitura ${d.leitura.toLowerCase()}` : ""}
              <span className="ml-auto text-xs text-texto/70">{dia(d.em)} {hora(d.em)}</span>
              {d.id && d.arquivo === false ? <span className="text-xs text-texto/50">sem arquivo no cofre</span> : d.id && urlDocumentoMesa(f.cpf, d.id) ? (
                <a href={urlDocumentoMesa(f.cpf, d.id)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-borda bg-white px-2 py-0.5 text-xs font-semibold text-marca hover:border-marca/40">
                  <ExternalLink className="h-3.5 w-3.5" /> Abrir</a>
              ) : d.id ? <span className="rounded-lg border border-borda px-2 py-0.5 text-xs text-texto/50">Abrir</span> : null}</li>
          ))}
        </ul>
      )}
      <div className="grid gap-2 sm:grid-cols-[180px_1fr_1fr]">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
          {TIPOS_DOC.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-borda bg-white text-sm font-semibold text-marca hover:border-marca/40">
          <Upload className="h-4 w-4" /> Anexar arquivo
          <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { const x = e.target.files?.[0]; if (x) setArquivo(x); e.target.value = ""; }} />
        </label>
        <button type="button" onClick={capturar} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-borda bg-white text-sm font-semibold text-marca hover:border-marca/40">
          <Camera className="h-4 w-4" /> Capturar
        </button>
        <input ref={toque} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { const x = e.target.files?.[0]; if (x) setArquivo(x); e.target.value = ""; }} />
      </div>
      {arquivo && (
        <div className="flex items-center gap-2 rounded-lg bg-bloco p-2.5 text-sm">
          <FileText className="h-4 w-4 shrink-0 text-marca" /> <span className="truncate">{arquivo.name}</span>
          <Button className="ml-auto h-9 text-sm" disabled={enviando} onClick={enviar}>{enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Enviar</Button>
        </div>
      )}
      {msg && <p className={cn("text-sm", msg.ok ? "text-sucesso-texto" : "text-erro")}>{msg.texto}</p>}
      {camera && <Webcam fechar={() => setCamera(false)} aoCapturar={(x) => { setArquivo(x); setCamera(false); }} />}
    </Card>
  );
}

function SeloTipo({ tipo }: { tipo: TipoTarefa }) {
  const t = TIPOS_TAREFA[tipo];
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", t.cor)}>{t.rotulo}</span>;
}

/** Meu dia: atrasadas, agora (próximas 2h) e mais tarde hoje. */
function MeuDia({ tarefas, aberta, abrir, concluir }: { tarefas: Tarefa[]; aberta?: string; abrir: (t: Tarefa) => void; concluir: (t: Tarefa) => void }) {
  const agora = new Date();
  const doDia = tarefas.filter((t) => !t.feita && new Date(t.quando) <= new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59));
  const grupos: [string, Tarefa[]][] = [
    ["Atrasadas", doDia.filter((t) => new Date(t.quando) < agora)],
    ["Hoje", doDia.filter((t) => new Date(t.quando) >= agora)],
  ];
  return (
    <div className="space-y-4">
      {grupos.map(([nome, lista]) => (
        <section key={nome} className="space-y-2">
          <p className={cn("text-xs font-bold uppercase tracking-wide", nome === "Atrasadas" ? "text-erro" : "text-titulo")}>{nome} · {lista.length}</p>
          {lista.length === 0 && <p className="text-sm text-texto/70">Nada aqui.</p>}
          {lista.sort((a, b) => a.quando.localeCompare(b.quando)).map((t) => (
            <div key={t.id} className={cn("rounded-xl border bg-white p-3", aberta === t.cliente.cpf ? "border-marca ring-2 ring-marca/20" : "border-borda")}>
              <button type="button" className="w-full text-left" onClick={() => abrir(t)}>
                <div className="flex items-center justify-between gap-2">
                  <SeloTipo tipo={t.tipo} />
                  <span className={cn("text-xs font-semibold", new Date(t.quando) < agora ? "text-erro" : "text-titulo")}>
                    {mesmoDia(new Date(t.quando), agora) ? hora(t.quando) : `${dia(t.quando)} ${hora(t.quando)}`}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-titulo">{t.cliente.nome}</p>
                <p className="text-sm">{t.titulo}</p>
                <p className="mt-1 text-[11px] text-texto/70">{t.responsavel} · {t.origem === "MOTOR" ? "criada pelo motor" : t.origem === "PANORAMA" ? "Panorama" : "manual"}</p>
              </button>
              {t.origem === "PANORAMA" ? (
                <p className="mt-2 text-[11px] text-texto/70">Do Panorama: concluir lá durante a transição.</p>
              ) : (
                <button type="button" onClick={() => concluir(t)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-marca hover:underline">
                  <Check className="h-3.5 w-3.5" /> Feito
                </button>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** Agenda da semana: tarefas por dia (substitui a agenda do Panorama). */
function Agenda({ tarefas, abrir }: { tarefas: Tarefa[]; abrir: (t: Tarefa) => void }) {
  const [desloc, setDesloc] = useState(0);
  const base = new Date(); base.setDate(base.getDate() - base.getDay() + desloc * 7); base.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + i); return d; });
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <CardTitle>Agenda da semana</CardTitle>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Semana anterior" onClick={() => setDesloc(desloc - 1)} className="rounded-lg p-1.5 hover:bg-gelo"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => setDesloc(0)} className="rounded-lg px-2 py-1 text-sm font-semibold text-marca hover:bg-gelo">Hoje</button>
          <button type="button" aria-label="Próxima semana" onClick={() => setDesloc(desloc + 1)} className="rounded-lg p-1.5 hover:bg-gelo"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {dias.map((d) => {
          const doDia = tarefas.filter((t) => mesmoDia(new Date(t.quando), d)).sort((a, b) => a.quando.localeCompare(b.quando));
          const hojeD = mesmoDia(d, new Date());
          return (
            <div key={d.toISOString()} className={cn("min-h-40 rounded-lg border p-1.5", hojeD ? "border-marca bg-gelo/60" : "border-borda bg-white")}>
              <p className="mb-1 text-xs font-bold text-titulo">{d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}</p>
              <div className="space-y-1">
                {doDia.map((t) => (
                  <button key={t.id} type="button" onClick={() => abrir(t)}
                    className={cn("block w-full rounded-md px-1.5 py-1 text-left text-[11px] leading-tight", t.feita ? "bg-bloco text-texto/60 line-through" : TIPOS_TAREFA[t.tipo].cor)}>
                    <b>{hora(t.quando)}</b> {t.cliente.nome.split(" ")[0]} · {TIPOS_TAREFA[t.tipo].rotulo}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Marca3({ rotulo, valor, perigo, pendente, onMudar }: { rotulo: string; valor: boolean; perigo?: boolean; pendente?: boolean; onMudar: (v: boolean) => void }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-semibold",
      valor ? (perigo ? "border-erro bg-erro-suave text-erro" : "border-marca bg-gelo text-marca") : pendente ? "border-destaque/50 bg-destaque-suave text-alerta-texto" : "border-borda bg-white text-titulo")}>
      <input type="checkbox" className="h-4 w-4 accent-marca" checked={valor} onChange={(e) => onMudar(e.target.checked)} />
      {rotulo}
    </label>
  );
}

/** Motivos de um clique para os finais (o time ainda pode escrever outro). */
const MOTIVOS: Partial<Record<Etapa, string[]>> = {
  CANCELADO: ["Cliente não assina", "Não enviou o cartão do benefício", "Sem contato com o cliente", "Pedido duplicado", "Banco cancelou", "Revertido para outro banco"],
  DESISTENCIA: ["Cliente desistiu", "Cliente não assina", "Não enviou o cartão do benefício", "Achou condição melhor"],
  RECUSADO: ["Banco recusou", "Sem margem", "Dados divergentes"],
};

/** Um contrato na ficha, com o botão de status (próximos status pela lógica do Panorama; final e reabrir pedem motivo). */
function ContratoFicha({ it, recarregar, reverter }: { it: ItemEsteira; recarregar: () => void; reverter?: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState<Etapa | "">("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const opcoes = it.proximas ?? proximas(it.etapa);
  const pedeMotivo = !!etapa && (FINAIS.includes(etapa) || FORA.includes(it.etapa));
  const fim = FINAIS.includes(it.etapa);
  async function salvar() {
    if (!etapa) return;
    setSalvando(true); setErro("");
    try { await apiMesa.marcarStatus(it.chave, etapa, motivo.trim()); setAberto(false); setEtapa(""); setMotivo(""); recarregar(); }
    catch { setErro("Não foi possível marcar agora. Tente de novo."); }
    finally { setSalvando(false); }
  }
  return (
    <div className={cn("rounded-lg border px-2.5 py-1.5 text-sm", it.atrasado ? "border-erro/50 bg-erro-suave/40" : fim ? "border-borda bg-white/70" : "border-borda bg-white")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", fim ? "bg-bloco text-titulo" : it.etapa === "REVISAR" ? "bg-destaque-suave text-alerta-texto" : "bg-marca text-white")}>{it.etapaNome ?? NOME_ETAPA[it.etapa] ?? it.etapa}</span>
        <b className="text-titulo">{[it.banco, it.tabela].filter(Boolean).join(" · ") || it.contrato}</b>
        {it.valor ? <span>{moeda(it.valor)}</span> : null}
        <span className="text-texto/70">{it.status}{it.marcadoPor ? ` · por ${it.marcadoPor}` : ""}</span>
        {!fim && <span className={cn("ml-auto inline-flex items-center gap-1 text-xs font-bold", it.atrasado ? "text-erro" : "text-titulo")}><Clock className="h-3.5 w-3.5" /> {it.diasUteis != null ? `${it.diasUteis} ${it.diasUteis === 1 ? "dia útil" : "dias úteis"}` : parado(it.horas)}</span>}
        {it.resumo && <span className="basis-full text-xs font-semibold text-marca">{it.resumo}</span>}
        {it.etapa === "REVERSAO" && reverter && (
          <button type="button" onClick={reverter}
            className="inline-flex items-center gap-1 rounded-lg bg-marca px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"><Plus className="h-3.5 w-3.5" /> Novo pedido (reversão)</button>
        )}
        <button type="button" onClick={() => setAberto(!aberto)}
          className={cn("inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold", fim ? "ml-auto" : "", aberto ? "border-marca bg-gelo text-marca" : "border-borda bg-white text-marca hover:bg-gelo")}>
          {fim || it.etapa === "REVISAR" ? "Reabrir" : "Mudar status"}
        </button>
      </div>
      {!fim && (it.previsao || ["DIGITACAO", "AUMENTO", "TEIMOSINHA", "PENDENCIA", "REVISAR"].includes(it.etapa)) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-titulo">Previsão de liberação:</span>
          <input type="date" defaultValue={it.previsao ?? ""} key={it.previsao ?? "vazio"}
            onChange={(ev) => { const v = ev.target.value; if (v && v.length === 10) apiMesa.previsao(it.chave, v).then(recarregar).catch(() => setErro("Não foi possível salvar a data.")); }}
            className="h-8 rounded-lg border border-borda bg-white px-2 text-xs" />
          {it.previsao && !it.previsaoPadrao && <button type="button" onClick={() => apiMesa.previsao(it.chave, "").then(recarregar).catch(() => undefined)} className="font-semibold text-marca hover:underline">Apagar</button>}
          {it.previsaoAviso ? <span className="rounded-full bg-destaque-suave px-2 py-0.5 font-semibold text-alerta-texto">{it.previsaoAviso}</span>
            : it.previsaoPadrao ? <span className="text-texto/70">Aumento libera a partir de 20/01 · sem prazo vermelho até a véspera</span>
            : it.previsao ? <span className="text-texto/70">sem prazo vermelho até a véspera</span>
            : <span className="text-texto/60">Teimosinha: 91 dias do DDB · desbloqueio: data que o INSS informa no 135</span>}
        </div>
      )}
      {it.rotina && !fim && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {(["desbloqueado", "anuencia"] as const).map((k) => (
            <Marca3 key={k} rotulo={k === "desbloqueado" ? "Benefício desbloqueado" : "Anuência feita"} pendente valor={!!it.rotina![k]}
              onMudar={(v) => apiMesa.rotina(it.chave, { [k]: v }).then(recarregar).catch(() => setErro("Não foi possível marcar agora."))} />
          ))}
          {it.rotinaCobrar && <span className="text-[11px] font-semibold text-erro">Passou de 1 dia na etapa sem a marcação: cobrar.</span>}
          {(it.etapa === "RETORNO_CIP" || it.etapa === "PORTABILIDADE") && Object.values(it.rotina).some((v) => !v) && (
            <span className="text-[11px] text-alerta-texto">Sem desbloqueio e anuência, o saldo volta e a portabilidade cancela.</span>
          )}
        </div>
      )}
      {it.alerta && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-destaque-suave px-2 py-0.5 text-[11px] font-semibold text-alerta-texto"><AlertTriangle className="h-3 w-3" /> {it.alerta}</span>
          {opcoes.includes("RECUSADO") && !aberto && (
            <button type="button" onClick={() => { setAberto(true); setEtapa("RECUSADO"); }} className="text-xs font-semibold text-erro hover:underline">Confirmar recusa</button>
          )}
        </div>
      )}
      {aberto && (
        <div className="mt-2 space-y-2 rounded-lg bg-bloco p-2">
          <div className="flex flex-wrap gap-1.5">
            {opcoes.map((op) => (
              <button key={op} type="button" onClick={() => setEtapa(op)}
                className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold",
                  etapa === op ? (FINAIS.includes(op) ? "border-erro bg-erro text-white" : "border-marca bg-marca text-white")
                    : FINAIS.includes(op) ? "border-erro/40 bg-white text-erro" : "border-borda bg-white text-titulo hover:border-marca/40")}>
                {NOME_ETAPA[op] ?? op}
              </button>
            ))}
          </div>
          {etapa && MOTIVOS[etapa] && (
            <div className="flex flex-wrap gap-1.5">
              {MOTIVOS[etapa]!.map((m) => (
                <button key={m} type="button" onClick={() => setMotivo(m)}
                  className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", motivo === m ? "border-marca bg-gelo text-marca" : "border-borda bg-white text-titulo hover:border-marca/40")}>{m}</button>
              ))}
            </div>
          )}
          {etapa && (
            <div className="flex flex-wrap gap-2">
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200}
                placeholder={pedeMotivo ? "Motivo (obrigatório): escolha acima ou escreva" : "Observação (opcional)"} className="h-9 min-w-0 flex-1 rounded-xl border border-borda bg-white px-3 text-sm" />
              <Button className="h-9 text-sm" disabled={salvando || (pedeMotivo && motivo.trim().length < 3)} onClick={salvar}>
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Marcar {NOME_ETAPA[etapa]}
              </Button>
            </div>
          )}
          {erro && <p className="text-xs text-erro">{erro}</p>}
          <p className="text-[11px] text-texto/70">Vale até o Panorama trazer uma tarefa mais nova deste contrato.</p>
        </div>
      )}
    </div>
  );
}

/** Fila do financeiro: contratos pagos à espera da baixa da comissão. "Comissão recebida" no Panorama já conta como baixa. */
function VisaoFinanceiro({ abrirFicha }: { abrirFicha: (cpf: string) => void }) {
  const [d, setD] = useState<Financeiro>();
  const [obs, setObs] = useState<Record<string, string>>({});
  const [erro, setErro] = useState(false);
  const ler = () => apiMesa.financeiro().then((x) => { setD(x); setErro(false); }).catch(() => setErro(true));
  useEffect(() => { ler(); }, []);
  if (!d) return <Card><p className="text-sm">{erro ? "Não foi possível carregar a fila do financeiro." : "Carregando a fila do financeiro…"}</p></Card>;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto/70">Pagos para dar baixa</p>
          <p className="text-3xl font-bold text-titulo">{d.fila.length}</p>
          <p className="text-sm">{moeda(d.totalFila)} em contratos</p>
        </Card>
      </div>
      <Card className="space-y-2">
        <CardTitle>Dar baixa na comissão</CardTitle>
        <p className="text-xs text-texto/70">Mais antigo primeiro. Quando o Panorama marca &ldquo;Comissão recebida&rdquo;, o contrato sai daqui sozinho.</p>
        {d.fila.length === 0 && <p className="text-sm text-texto/70">Nenhum pago esperando baixa.</p>}
        {d.fila.map((p) => (
          <div key={p.chave} className="flex flex-wrap items-center gap-2 border-t border-borda py-2 text-sm first:border-t-0">
            <button type="button" onClick={() => abrirFicha(p.cpf)} className="min-w-0 text-left">
              <b className="text-titulo hover:underline">{p.nome || mascaraCpf(p.cpf)}</b>
              <span className="block text-xs text-texto/70">{[p.banco, p.tabela, p.contrato].filter(Boolean).join(" · ")} · pago em {dia(p.desde)}</span>
            </button>
            <span className="ml-auto font-semibold text-titulo">{moeda(p.valor)}</span>
            <input value={obs[p.chave] ?? ""} onChange={(e) => setObs({ ...obs, [p.chave]: e.target.value })} placeholder="Obs. (opcional)" maxLength={200}
              className="h-9 w-44 rounded-xl border border-borda px-2 text-sm" />
            <Button className="h-9 text-sm" onClick={() => apiMesa.baixa(p.chave, (obs[p.chave] ?? "").trim()).then(ler).catch(() => setErro(true))}>
              <Check className="h-4 w-4" /> Dar baixa
            </Button>
          </div>
        ))}
        {erro && <p className="text-xs text-erro">Não foi possível dar a baixa agora. Tente de novo.</p>}
      </Card>
      {d.baixados.length > 0 && (
        <Card className="space-y-2">
          <CardTitle>Já baixados</CardTitle>
          {d.baixados.slice(0, 30).map((p) => (
            <p key={p.chave} className="flex flex-wrap gap-x-2 border-t border-borda py-1.5 text-sm first:border-t-0">
              <b className="text-titulo">{p.nome || mascaraCpf(p.cpf)}</b><span>{moeda(p.valor)}</span>
              <span className="ml-auto text-xs text-texto/70">{p.baixa ? `baixa por ${p.baixa.por} em ${dia(p.baixa.em)}${p.baixa.obs ? ` · ${p.baixa.obs}` : ""}` : "Comissão recebida no Panorama"}</span>
            </p>
          ))}
        </Card>
      )}
    </div>
  );
}

/** Ficha do cliente: cadastro com marcas, benefícios, contratos, pedidos, linha do tempo e ações. */
function FichaCliente({ f, recarregar, aoAgendar }: { f: Ficha; recarregar: () => void; aoAgendar: () => void }) {
  const [marcas, setMarcas] = useState(f.marcas);
  const [nota, setNota] = useState("");
  const [revertendo, setRevertendo] = useState<ItemEsteira>();
  const [verDados, setVerDados] = useState(false);
  useEffect(() => setVerDados(false), [f.cpf]);
  const [novo, setNovo] = useState<{ quando: string; tipo: TipoTarefa; titulo: string }>({ quando: "", tipo: "RETORNO", titulo: "" });
  useEffect(() => setMarcas(f.marcas), [f]);
  const mudarMarca = (k: keyof Ficha["marcas"], v: boolean) => { const m = { ...marcas, [k]: v }; setMarcas(m); apiMesa.marcar(f.cpf, m); };
  const tel = soDigitos(f.celular);
  async function registrar(tipo: "LIGACAO" | "MENSAGEM" | "VIDEO" | "NOTA", texto: string) { await apiMesa.registrar(f.cpf, tipo, texto); recarregar(); }
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-xl font-bold text-titulo">{f.nome}
              <button type="button" onClick={() => setVerDados(!verDados)}
                className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold",
                  verDados ? "border-marca bg-gelo text-marca" : "border-borda bg-white text-marca hover:border-marca/40")}>
                {verDados ? <EyeOff className="h-3.5 w-3.5" /> : <IdCard className="h-3.5 w-3.5" />} Dados cadastrais</button>
            </p>
            <p className="text-sm">CPF {mascaraCpf(f.cpf)} · nasc. {f.nascimento && !isNaN(new Date(f.nascimento + "T12:00").getTime()) ? new Date(f.nascimento + "T12:00").toLocaleDateString("pt-BR") : "não informado"} · {f.email ?? "sem e-mail"}</p>
            <p className="text-sm">{SETORES[f.setor]} · {f.responsavel || "sem responsável"}</p>
          </div>
        </div>
        {verDados && <DadosFicha cpf={f.cpf} fechar={() => setVerDados(false)} />}
        {f.esteira.filter((x) => !FINAIS.includes(x.etapa)).length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wide text-titulo">Na esteira</p>
            {f.esteira.filter((x) => !FINAIS.includes(x.etapa)).map((it) => (
              <ContratoFicha key={it.chave} it={it} recarregar={recarregar} reverter={() => setRevertendo(it)} />
            ))}
          </div>
        )}
        {f.propostas && f.propostas.length > 0 && (
          <details open className="rounded-xl border border-borda bg-bloco/40 p-2.5">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-titulo">Propostas do pedido</summary>
            <div className="mt-2"><Grupos grupos={f.propostas} /></div>
          </details>
        )}
        {f.esteira.some((x) => FINAIS.includes(x.etapa)) && (
          <details className="rounded-lg border border-borda bg-bloco/50 px-2.5 py-1.5">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-titulo">
              Encerrados nos últimos 30 dias · {f.esteira.filter((x) => FINAIS.includes(x.etapa)).length}
            </summary>
            <div className="mt-1.5 space-y-1.5">
              {f.esteira.filter((x) => FINAIS.includes(x.etapa)).map((it) => (
                <ContratoFicha key={it.chave} it={it} recarregar={recarregar} />
              ))}
            </div>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Marca3 rotulo="Blacklist" perigo valor={marcas.blacklist} onMudar={(v) => mudarMarca("blacklist", v)} />
          <Marca3 rotulo="Biometria TSE" valor={marcas.biometriaTse} onMudar={(v) => mudarMarca("biometriaTse", v)} />
          <Marca3 rotulo="Tem Meu INSS" valor={marcas.temMeuInss} onMudar={(v) => mudarMarca("temMeuInss", v)} />
        </div>
        {marcas.blacklist && <p className="flex items-center gap-2 rounded-lg bg-erro-suave p-2 text-sm text-erro"><ShieldAlert className="h-4 w-4" /> Cliente em blacklist: não ofertar.</p>}
        <div className="flex flex-wrap gap-2">
          <a href={`https://wa.me/55${tel}`} target="_blank" rel="noopener noreferrer" onClick={() => registrar("MENSAGEM", "Abriu conversa no WhatsApp")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          <a href={`tel:+55${tel}`} onClick={() => registrar("LIGACAO", "Ligação iniciada")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Phone className="h-4 w-4" /> Ligar</a>
          <button type="button" onClick={() => { const u = salaVideo(); window.open(u, "_blank", "noopener"); registrar("VIDEO", "Abriu sala no Google Meet (copie o link da reunião para o cliente)"); }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo"><Video className="h-4 w-4" /> Vídeo</button>
        </div>
      </Card>

      <Card className="space-y-2">
        <CardTitle>Agendar próxima tarefa</CardTitle>
        <div className="grid gap-2 sm:grid-cols-[1fr_150px_190px]">
          <input value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} placeholder="O que fazer (ex.: ligar para ofertar)"
            className="h-10 rounded-xl border border-borda px-3 text-sm" />
          <select value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value as TipoTarefa })} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
            {Object.entries(TIPOS_TAREFA).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
          </select>
          <input type="datetime-local" value={novo.quando} onChange={(e) => setNovo({ ...novo, quando: e.target.value })} className="h-10 rounded-xl border border-borda px-2 text-sm" />
        </div>
        <Button className="h-10 text-sm" disabled={!novo.titulo.trim() || !novo.quando}
          onClick={() => apiMesa.agendar({ cpf: f.cpf, tipo: novo.tipo, titulo: novo.titulo.trim(), quando: new Date(novo.quando).toISOString() })
            .then(() => { setNovo({ quando: "", tipo: "RETORNO", titulo: "" }); aoAgendar(); })}>
          <Plus className="h-4 w-4" /> Agendar
        </Button>
      </Card>

      {revertendo && <ReversaoDialog f={f} it={revertendo} fechar={() => setRevertendo(undefined)} recarregar={recarregar} />}
      <DocumentosFicha f={f} recarregar={recarregar} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-2">
          <CardTitle>Benefícios</CardTitle>
          {f.beneficios.map((b) => (
            <p key={b.nbFinal} className="text-sm"><b className="text-titulo">{b.especie}</b> · final {b.nbFinal}<br />Margem livre {moeda(b.margemLivre)}{b.margemCartao != null ? ` · cartão ${moeda(b.margemCartao)}` : ""}{b.banco ? ` · recebe no ${b.banco}` : ""}</p>
          ))}
        </Card>
        <Card className="space-y-2">
          <CardTitle>Contratos ativos</CardTitle>
          {f.contratos.map((c, i) => (
            <p key={i} className="text-sm"><b className="text-titulo">{c.banco}</b> · {moeda(c.parcela)} · {c.pagas}/{c.prazo} pagas · saldo {moeda(c.saldo)}</p>
          ))}
        </Card>
      </div>

      <Card className="space-y-2">
        <CardTitle>Pedidos</CardTitle>
        {f.pedidos.map((p) => <p key={p.protocolo} className="text-sm"><b className="text-titulo">{p.protocolo}</b> · {p.status} · {moeda(p.valor)} em {p.prazo}x{p.parceiro ? ` · ${p.parceiro}` : ""}</p>)}
      </Card>

      <Card className="space-y-3">
        <CardTitle>Linha do tempo</CardTitle>
        <div className="flex gap-2">
          <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Anotar (ex.: cliente pediu retorno depois das 14h)" className="h-10 flex-1 rounded-xl border border-borda px-3 text-sm" />
          <Button variante="secundario" className="h-10 text-sm" disabled={!nota.trim()} onClick={() => registrar("NOTA", nota.trim()).then(() => setNota(""))}>Anotar</Button>
        </div>
        <ol className="space-y-2">
          {f.linhaDoTempo.map((e, i) => (
            <li key={i} className="border-l-2 border-borda pl-3 text-sm">
              <span className="text-xs text-texto/70">{dia(e.quando)} {hora(e.quando)} · {e.tipo.toLowerCase()}{e.quem ? ` · ${e.quem}` : ""}</span><br />{e.texto}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

/** Caixa preta: regras aplicadas e tabelas por banco, para reversão (só o time vê). */
function CaixaPreta({ f }: { f: Ficha }) {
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
      <Card className="space-y-2">
        <CardTitle>Tabelas por banco</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-texto/70"><th className="py-1 pr-2">Banco · tabela</th><th className="px-1.5">Prazo</th><th className="px-1.5">Coef.</th><th className="px-1.5">Juros</th><th className="pl-1.5 text-right">Valor</th></tr></thead>
            <tbody>
              {f.caixaPreta.tabelas.map((t, i) => (
                <tr key={i} className={cn("border-t border-borda align-top", t.motivo && "text-texto/60")}>
                  <td className="py-1.5"><b className="text-titulo">{t.banco}</b><br />{t.tabela}{t.motivo && <><br /><span className="text-erro">{t.motivo}</span></>}</td>
                  <td className="px-1.5">{t.prazo}x</td><td className="px-1.5">{t.coeficiente.toFixed(5)}</td><td className="px-1.5">{t.taxa != null ? `${t.taxa.toFixed(2)}%` : "-"}</td>
                  <td className="whitespace-nowrap pl-1.5 text-right font-semibold">{t.valor ? moeda(t.valor) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function Mesa() {
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [aba, setAba] = useState<"esteira" | "dia" | "agenda">("esteira");
  const [esteira, setEsteira] = useState<Esteira>();
  const [gestao, setGestao] = useState(false);
  const [visao, setVisao] = useState<"operacao" | "gestao" | "financeiro">("operacao");
  const [painel, setPainel] = useState<Gestao>();
  const [respFila, setRespFila] = useState("");
  useEffect(() => { if (visao === "gestao") apiMesa.gestao().then(setPainel).catch(() => undefined); }, [visao]);
  const [abas, setAbas] = useState<Set<Aba>>(new Set());
  useEffect(() => { minhasAbas().then((a) => { setAbas(a); setGestao(a.has("gestao")); }); }, []);
  const [etapa, setEtapa] = useState<Etapa>();
  const [setor, setSetor] = useState<Setor | "">("");
  const [busca, setBusca] = useState("");
  const [cpf, setCpf] = useState<string>();
  const [ficha, setFicha] = useState<Ficha>();
  const [achados, setAchados] = useState<{ cpf: string; nome: string }[]>([]);
  useEffect(() => {
    if (busca.trim().length < 3) { setAchados([]); return; }
    const t = setTimeout(() => apiMesa.busca(busca.trim()).then(setAchados).catch(() => setAchados([])), 350);
    return () => clearTimeout(t);
  }, [busca]);
  const carregar = () => apiMesa.tarefas().then(setTarefas);
  // /equipe/mesa/?cpf=... (vindo do painel de vendas) abre a ficha direto
  useEffect(() => { const c = soDigitos(new URLSearchParams(window.location.search).get("cpf") ?? ""); if (c.length === 11) setCpf(c); }, []);
  useEffect(() => { carregar(); }, []);
  useEffect(() => {
    const ler = () => apiMesa.esteira(etapa).then(setEsteira).catch(() => undefined);
    ler();
    const t = setInterval(ler, 30_000);
    return () => clearInterval(t);
  }, [etapa]);
  useEffect(() => { if (cpf) apiMesa.ficha(cpf).then(setFicha); }, [cpf]);
  useEffect(() => { const n = esteira?.pedidosSemDono ?? 0; document.title = n > 0 ? `(${n}) Pedido · Mesa` : "Mesa"; }, [esteira?.pedidosSemDono]);
  const recarregarFicha = () => { if (cpf) apiMesa.ficha(cpf).then(setFicha); carregar(); apiMesa.esteira(etapa).then(setEsteira).catch(() => undefined); };

  const visiveis = useMemo(() => tarefas.filter((t) => (!setor || t.setor === setor)
    && (!busca || t.cliente.nome.toLowerCase().includes(busca.toLowerCase()) || t.cliente.cpf.includes(soDigitos(busca) || "§"))), [tarefas, setor, busca]);
  const abrir = (t: Tarefa) => { setCpf(t.cliente.cpf); setAba(aba); };

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-borda bg-white">
        <div className="flex h-16 items-center gap-4 px-4">
          <Marca area="Mesa" />
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-texto/60" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou CPF"
              className="h-10 w-full rounded-xl border border-borda pl-9 pr-3 text-sm" />
            {achados.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-30 max-h-72 overflow-y-auto rounded-xl border border-borda bg-white p-1 shadow-lg">
                {achados.map((a) => (
                  <button key={a.cpf} type="button" onClick={() => { setCpf(a.cpf); setBusca(""); }}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gelo">
                    <b className="text-titulo">{a.nome}</b> · {mascaraCpf(a.cpf)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <select value={setor} onChange={(e) => setSetor(e.target.value as Setor | "")} className="h-10 rounded-xl border border-borda bg-white px-2 text-sm">
            <option value="">Todos os setores</option>
            {Object.entries(SETORES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <nav className="ml-auto flex gap-1 text-sm">
            {gestao && (
              <button type="button" onClick={() => setVisao(visao === "gestao" ? "operacao" : "gestao")}
                className={cn("whitespace-nowrap rounded-lg px-3 py-2 font-semibold", visao === "gestao" ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>Gestão</button>
            )}
            {abas.has("financeiro") && (
              <button type="button" onClick={() => setVisao(visao === "financeiro" ? "operacao" : "financeiro")}
                className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 font-semibold", visao === "financeiro" ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                <Banknote className="h-4 w-4" /> Financeiro{esteira?.financeiro ? <span className={cn("rounded-full px-1.5 text-[11px] font-bold", visao === "financeiro" ? "bg-white text-marca" : "bg-marca text-white")}>{esteira.financeiro}</span> : null}
              </button>
            )}
            {abas.has("vendas") && <Link href="/equipe/minha-mesa" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Vendas</Link>}
            {(abas.has("vendas") || abas.has("gestao")) && <Link href="/equipe/vendas" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Gestão de vendas</Link>}
            {abas.has("funil") && <Link href="/equipe/funil" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Funil</Link>}
            {abas.has("minha_producao") && <Link href="/equipe/minha-producao" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Minha produção</Link>}
            {abas.has("comissoes") && <Link href="/equipe/comissoes" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Comissões</Link>}
            {abas.has("acessos") && <Link href="/equipe/acessos" className="whitespace-nowrap rounded-lg px-3 py-2 font-semibold text-titulo hover:bg-gelo">Acessos</Link>}
          </nav>
        </div>
        <EsteiraTopo e={esteira} ativa={esteira?.etapa} escolher={(et) => { setEtapa(et); setRespFila(""); setAba("esteira"); setVisao("operacao"); }} />
        {(esteira?.previsoesHoje ?? 0) > 0 && (
          <p className="-mt-1 mx-4 mb-2 inline-flex items-center gap-1.5 rounded-lg bg-destaque-suave px-2.5 py-1 text-xs font-semibold text-alerta-texto">
            <CalendarDays className="h-3.5 w-3.5" /> {esteira!.previsoesHoje} {esteira!.previsoesHoje === 1 ? "contrato libera" : "contratos liberam"} hoje ou amanhã: confira na etapa (selo laranja no card)
          </p>
        )}
        {esteira?.importadoEm && <p className="-mt-2 px-4 pb-2 text-[11px] text-texto/60">Panorama importado em {dia(esteira.importadoEm)} às {hora(esteira.importadoEm)}
          {esteira.faxina && esteira.faxina.recusados + esteira.faxina.motor + esteira.faxina.revisar > 0 && (
            <> · Faxina: {esteira.faxina.recusados} recusados e {esteira.faxina.motor} desistências/cancelamentos do motor saíram da esteira{esteira.faxina.revisar ? `; ${esteira.faxina.revisar} parados há mais de 90 dias em “Parados para revisar”` : ""}{esteira.faxina.alertas ? `; ${esteira.faxina.alertas} com selo de recusa para conferir` : ""}</>
          )}</p>}
      </header>
      {visao === "financeiro" ? (
        <div className="p-4"><VisaoFinanceiro abrirFicha={(c) => { setCpf(c); setVisao("operacao"); }} /></div>
      ) : visao === "gestao" ? (
        <div className="p-4">
          <VisaoGestao g={painel} abrirFila={(et, r) => { setEtapa(et); setRespFila(r ?? ""); setAba("esteira"); setVisao("operacao"); }}
            abrirFicha={(c) => { setCpf(c); setVisao("operacao"); }} />
        </div>
      ) : (
      <div className="grid gap-4 p-4 xl:grid-cols-[340px_minmax(0,1fr)_400px]">
        <aside className="space-y-3">
          <div className="flex rounded-xl border border-borda bg-white p-1 text-sm">
            {([["esteira", "Esteira", Layers], ["dia", "Meu dia", ListTodo], ["agenda", "Agenda", CalendarDays]] as const).map(([v, t, I]) => (
              <button key={v} type="button" onClick={() => setAba(v)}
                className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-semibold", aba === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>
                <I className="h-4 w-4" /> {t}
              </button>
            ))}
          </div>
          {aba === "esteira" ? (
            esteira ? <FilaEtapa e={esteira} aberta={cpf} abrir={(it) => setCpf(it.cpf)} respInicial={respFila}
              pegar={(it, soltar) => apiMesa.pegar(it.chave, soltar).then(() => apiMesa.esteira(etapa).then(setEsteira)).catch(() => undefined)} /> : <p className="text-sm">Carregando…</p>
          ) : aba === "dia" ? (
            <MeuDia tarefas={visiveis} aberta={cpf} abrir={abrir} concluir={(t) => apiMesa.concluir(t.id).then(carregar)} />
          ) : (
            <p className="text-sm">A agenda da semana abre ao lado. Clique numa tarefa para abrir a ficha.</p>
          )}
        </aside>
        <main className="min-w-0 space-y-4">
          {aba === "agenda" && <Agenda tarefas={visiveis} abrir={abrir} />}
          {ficha ? <FichaCliente f={ficha} recarregar={recarregarFicha} aoAgendar={carregar} />
            : aba !== "agenda" && <Card><p className="text-sm">Escolha um contrato na esteira (ou uma tarefa em &ldquo;Meu dia&rdquo;) para abrir a ficha.</p></Card>}
        </main>
        <aside>{ficha && <CaixaPreta f={ficha} />}</aside>
      </div>
      )}
    </div>
  );
}
