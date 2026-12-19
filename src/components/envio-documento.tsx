"use client";
import { useState } from "react";
import { Camera, CheckCircle2, FileText, Loader2, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { api, TAMANHO_MAXIMO, type ArquivoEnvio } from "@/lib/api";
import type { AlvoDocumento, GrupoDocumento, SituacaoDocumento } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const ACEITOS = "image/*,application/pdf";

function Seletor({ rotulo, arquivo, onEscolher }: { rotulo: string; arquivo?: File; onEscolher: (f: File) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-titulo">{rotulo}</p>
      {arquivo ? (
        <p className="flex items-center gap-2 truncate rounded-lg bg-bloco p-2.5 text-sm"><FileText className="h-4 w-4 shrink-0 text-marca" /> {arquivo.name}</p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {([["Tirar foto", Camera, "environment"], ["Arquivo", Upload, undefined]] as const).map(([r, I, cap]) => (
          <label key={r} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-borda bg-white text-sm font-semibold text-marca hover:border-marca/40">
            <I className="h-4 w-4" /> {arquivo ? (r === "Tirar foto" ? "Tirar outra" : "Trocar") : r}
            <input type="file" accept={ACEITOS} capture={cap} className="sr-only"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onEscolher(f); e.target.value = ""; }} />
          </label>
        ))}
      </div>
    </div>
  );
}

export function SeloDocumento({ s }: { s?: SituacaoDocumento }) {
  if (!s) return <span className="rounded-full bg-bloco px-2.5 py-1 text-xs font-semibold">Pendente</span>;
  const m = {
    LENDO: ["bg-destaque-suave text-alerta-texto", "Lendo..."],
    LIDO: ["bg-sucesso-suave text-sucesso-texto", "Lido"],
    RECEBIDO: ["bg-sucesso-suave text-sucesso-texto", "Recebido"],
    RECUSADO: ["bg-erro-suave text-erro", "Recusado"],
  }[s.estado];
  return <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", m[0])}>{m[1]}</span>;
}

/**
 * Envia um documento ao motor (Worker → cofre → OCR). Para RG/CNH pede frente e verso,
 * ou um único PDF com os dois lados.
 */
export function EnvioDocumento({
  alvo, tipo, titulo, ajuda, situacao, extra, onEnviado, escolherIdentidade, rotuloBotao,
}: {
  /** texto do botão de envio (padrão: "Enviar") */
  rotuloBotao?: string;
  alvo: AlvoDocumento;
  tipo: GrupoDocumento;
  titulo: string;
  ajuda?: React.ReactNode;
  situacao?: SituacaoDocumento;
  extra?: { celular?: string; nome?: string };
  onEnviado?: () => void;
  /** RG, CIN ou CNH: deixa o parceiro escolher qual vai mandar */
  escolherIdentidade?: boolean;
}) {
  const [qual, setQual] = useState<GrupoDocumento>(tipo);
  const [frente, setFrente] = useState<File>();
  const [verso, setVerso] = useState<File>();
  const [unico, setUnico] = useState<File>();
  const [modoPdf, setModoPdf] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [reenviar, setReenviar] = useState(false);

  const identidade = qual === "RG" || qual === "CNH" || qual === "CIN";
  const doisLados = identidade && !modoPdf;
  const pronto = doisLados ? !!frente && !!verso : !!unico;
  const aberto = !situacao || situacao.estado === "RECUSADO" || reenviar;

  async function enviar() {
    const arquivos: ArquivoEnvio[] = doisLados
      ? [{ campo: "file_frente", arquivo: frente! }, { campo: "file_verso", arquivo: verso! }]
      : [{ campo: "file_unico", arquivo: unico! }];
    if (arquivos.some((a) => a.arquivo.size > TAMANHO_MAXIMO)) { setFalha("Arquivo maior que 10 MB. Tire a foto de novo ou mande um PDF menor."); return; }
    setEnviando(true); setFalha("");
    try {
      const r = await api.enviarDocumento(alvo, qual, arquivos, extra);
      if (!r.ok) { setFalha(r.mensagem || "O documento não foi aceito. Confira e envie de novo."); return; }
      setFrente(undefined); setVerso(undefined); setUnico(undefined); setReenviar(false);
      onEnviado?.();
    } catch (e) {
      setFalha(e instanceof Error ? e.message : "Não foi possível enviar agora.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <CardTitle>{titulo}</CardTitle>
          {ajuda && <div className="text-sm">{ajuda}</div>}
        </div>
        <SeloDocumento s={situacao} />
      </div>

      {situacao?.estado === "LENDO" && !reenviar && (
        <p className="flex items-center gap-2 rounded-lg bg-bloco p-3 text-sm"><Loader2 className="h-4 w-4 animate-spin text-marca" /> Recebido. Estamos lendo o documento, leva alguns segundos.</p>
      )}
      {(situacao?.estado === "LIDO" || situacao?.estado === "RECEBIDO") && !reenviar && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-sucesso-suave p-3 text-sm text-sucesso-texto">
          <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> {situacao.mensagem || (situacao.estado === "LIDO" ? "Documento lido." : "Documento recebido.")}</span>
          <button type="button" className="font-semibold underline" onClick={() => setReenviar(true)}>Enviar outro</button>
        </div>
      )}
      {situacao?.estado === "RECUSADO" && (
        <p className="flex items-start gap-2 rounded-lg bg-erro-suave p-3 text-sm text-erro"><XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {situacao.mensagem}</p>
      )}

      {aberto && (
        <div className="space-y-3">
          {escolherIdentidade && (
            <div className="grid grid-cols-3 gap-2">
              {(["RG", "CIN", "CNH"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setQual(t)}
                  className={cn("h-11 rounded-xl border text-sm font-semibold", qual === t ? "border-marca bg-gelo text-marca" : "border-borda bg-white")}>{t}</button>
              ))}
            </div>
          )}
          {identidade && (
            <div className="flex rounded-xl border border-borda p-1 text-sm" role="tablist" aria-label="Como enviar">
              {([[false, "Frente e verso separados"], [true, "Arquivo único"]] as const).map(([v, t]) => (
                <button key={t} type="button" role="tab" aria-selected={modoPdf === v} onClick={() => setModoPdf(v)}
                  className={cn("flex-1 rounded-lg px-3 py-2 font-semibold", modoPdf === v ? "bg-marca text-white" : "text-titulo hover:bg-gelo")}>{t}</button>
              ))}
            </div>
          )}
          {doisLados ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Seletor rotulo="Frente" arquivo={frente} onEscolher={setFrente} />
              <Seletor rotulo="Verso" arquivo={verso} onEscolher={setVerso} />
            </div>
          ) : (
            <Seletor rotulo={identidade ? "PDF ou foto com os dois lados" : "Arquivo"} arquivo={unico} onEscolher={setUnico} />
          )}
          {falha && <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{falha}</p>}
          <Button type="button" className="w-full" disabled={!pronto} carregando={enviando} onClick={enviar}>{rotuloBotao ?? "Enviar"}</Button>
        </div>
      )}
    </Card>
  );
}
