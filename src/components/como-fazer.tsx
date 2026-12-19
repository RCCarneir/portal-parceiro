"use client";
import { useEffect, useState } from "react";
import { ChevronDown, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type TemaAjuda = "extrato" | "desbloqueio" | "anuencia";
type Material = { titulo: string; video?: string; passos?: string[] };

let cache: Promise<Record<string, Material>> | undefined;
/** /materiais.json no próprio site: os links dos vídeos mudam sem publicar código novo. */
function materiais() {
  cache ??= fetch("/materiais.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return cache;
}

function youtube(url: string) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/** Ajuda do passo a passo (vídeo + passos), para o parceiro e para o cliente. Fechada por padrão. */
export function ComoFazer({ tema, aberto = false, className }: { tema: TemaAjuda; aberto?: boolean; className?: string }) {
  const [m, setM] = useState<Material>();
  const [abrir, setAbrir] = useState(aberto);
  useEffect(() => { materiais().then((x) => setM(x[tema])); }, [tema]);
  if (!m) return null;
  const emb = m.video ? youtube(m.video) : null;
  return (
    <div className={cn("rounded-xl border border-borda bg-white", className)}>
      <button type="button" onClick={() => setAbrir(!abrir)} aria-expanded={abrir}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-marca">
        <PlayCircle className="h-5 w-5 shrink-0" />
        <span className="flex-1">{m.titulo}</span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", abrir && "rotate-180")} />
      </button>
      {abrir && (
        <div className="space-y-3 border-t border-borda px-3 py-3 text-sm">
          {emb ? (
            <div className={cn("overflow-hidden rounded-lg bg-black", /\/shorts\//.test(m.video ?? "") ? "mx-auto aspect-[9/16] max-w-[280px]" : "aspect-video")}>
              <iframe src={emb} title={m.titulo} className="h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
            </div>
          ) : m.video ? (
            <a href={m.video} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-marca underline">
              <PlayCircle className="h-4 w-4" /> Ver o vídeo
            </a>
          ) : null}
          {!!m.passos?.length && (
            <ol className="list-decimal space-y-1 pl-5">
              {m.passos.map((p) => <li key={p}>{p}</li>)}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
