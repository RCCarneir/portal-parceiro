"use client";
/**
 * Ficha do cliente compartilhada (21/12): dados cadastrais (copiar em um clique, abertura registrada) e documentos
 * (anexar ou capturar; vão pelo mesmo upload do motor, que lê, valida e reconsulta). Saíram da página da Mesa para a
 * tela Vendas usar os mesmos.
 */
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Copy, ExternalLink, EyeOff, FileText, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { TAMANHO_MAXIMO } from "@/lib/api";
import { apiMesa, urlDocumentoMesa, type DadosDigitacao, type Ficha, type GrupoCampos } from "@/lib/mesa";
import { cn } from "@/lib/utils";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

const TIPOS_DOC: [string, string][] = [["EXTRATO", "Extrato do benefício"], ["RG", "RG"], ["CIN", "CIN"], ["CNH", "CNH"],
  ["CARTAO_BENEFICIO", "Cartão do benefício"], ["SELFIE", "Selfie com documento"]];

/** Webcam do computador (no celular o "Capturar" abre a câmera do aparelho). */
export function Webcam({ aoCapturar, fechar }: { aoCapturar: (f: File) => void; fechar: () => void }) {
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
export function Grupos({ grupos }: { grupos: GrupoCampos[] }) {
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
export function DadosFicha({ cpf, fechar }: { cpf: string; fechar: () => void }) {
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
export function DocumentosFicha({ f, recarregar }: { f: Ficha; recarregar: () => void }) {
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

