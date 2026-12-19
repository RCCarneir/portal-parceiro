"use client";
import { useState } from "react";
import { Copy, Link2, Share2 } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

/** Gera o link pessoal do cliente para ele acompanhar o contrato no celular. */
export function LinkCliente({ protocolo }: { protocolo: string }) {
  const [url, setUrl] = useState("");
  const [aviso, setAviso] = useState("");
  const [gerando, setGerando] = useState(false);

  async function gerar() {
    setGerando(true); setAviso("");
    try {
      setUrl((await api.linkCliente(protocolo)).url);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Não foi possível gerar agora.");
    } finally {
      setGerando(false);
    }
  }

  const texto = `Acompanhe o seu contrato pelo celular: ${url}`;
  return (
    <Card className="space-y-3">
      <CardTitle className="flex items-center gap-2"><Link2 className="h-5 w-5 text-marca" /> Acompanhamento do cliente</CardTitle>
      {!url ? (
        <>
          <p className="text-sm">Gere o link pessoal do cliente. Ele confirma a data de nascimento e acompanha o contrato pelo celular.</p>
          <Button variante="secundario" className="w-full" carregando={gerando} onClick={gerar}>Gerar link do cliente</Button>
        </>
      ) : (
        <>
          <p className="break-all rounded-lg bg-bloco px-3 py-2 text-xs">{url}</p>
          <div className="flex gap-2">
            <Button variante="secundario" className="flex-1 text-sm"
              onClick={() => navigator.clipboard.writeText(url).then(() => setAviso("Link copiado."))}>
              <Copy className="h-4 w-4" /> Copiar
            </Button>
            <a className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-acao px-4 text-sm font-semibold text-white hover:bg-acao-hover"
              href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">
              <Share2 className="h-4 w-4" /> WhatsApp
            </a>
          </div>
          <p className="text-xs text-texto/80">Gerar de novo cancela o link anterior.</p>
        </>
      )}
      {aviso && <p role="status" className="text-sm text-marca">{aviso}</p>}
    </Card>
  );
}
