"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { AlvoDocumento, StatusDocumentos } from "./tipos";

/** Situação dos documentos no motor. Enquanto algum estiver sendo lido (ou a oferta sendo refeita), consulta a cada 3 s. */
export function useDocumentos(alvo: AlvoDocumento | undefined) {
  const [status, setStatus] = useState<StatusDocumentos>();
  const chave = alvo ? JSON.stringify(alvo) : "";
  const vivo = useRef(true);

  const recarregar = useCallback(async () => {
    if (!chave) return;
    try {
      const s = await api.statusDocumentos(JSON.parse(chave));
      if (vivo.current) setStatus(s);
    } catch {}
  }, [chave]);

  useEffect(() => {
    vivo.current = true;
    recarregar();
    return () => { vivo.current = false; };
  }, [recarregar]);

  // lendo o documento ou o motor ainda refazendo a oferta com o extrato
  const lendo = Object.values(status?.docs ?? {}).some((d) => d?.estado === "LENDO") || status?.confirmacao?.estado === "PROCESSANDO";
  useEffect(() => {
    if (!lendo) return;
    const t = setInterval(recarregar, 3000);
    return () => clearInterval(t);
  }, [lendo, recarregar]);

  return { status, recarregar };
}
