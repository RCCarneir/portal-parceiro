"use client";
import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { linkWhatsapp, type LinkSenha } from "@/lib/acessos";

/** Mostra o link de criar senha (uso único) com "Copiar" e "Mandar pelo WhatsApp". */
export function CaixaLinkSenha({ l, titulo = "Acesso liberado", aoFechar }: { l: LinkSenha; titulo?: string; aoFechar?: () => void }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="space-y-3 rounded-xl border border-sucesso/40 bg-sucesso-suave p-4">
      <p className="font-bold text-sucesso-texto">{titulo}</p>
      <p className="text-sm text-titulo">
        Mande este link para {l.nome ? <b>{l.nome.split(" ")[0]}</b> : "a pessoa"} criar a senha. Ele vale por {Math.round(l.validoHoras / 24)} dias e só pode ser usado uma vez.
      </p>
      <p className="break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-titulo">{l.link}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => navigator.clipboard?.writeText(l.link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); })}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-borda bg-white px-3 text-sm font-semibold text-marca hover:bg-gelo">
          {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copiado ? "Copiado" : "Copiar link"}
        </button>
        <a href={linkWhatsapp(l.celular, l.nome, l.link)} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sucesso px-3 text-sm font-semibold text-white hover:opacity-90">
          <MessageCircle className="h-4 w-4" /> Mandar pelo WhatsApp
        </a>
        {aoFechar && <button type="button" onClick={aoFechar} className="ml-auto h-10 px-3 text-sm font-medium text-marca hover:underline">Fechar</button>}
      </div>
    </div>
  );
}
