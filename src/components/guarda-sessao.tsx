"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * Confere a sessão ao abrir a área logada. Sem sessão, a camada de dados já
 * leva para /entrar; aqui só seguramos a tela até a resposta chegar.
 */
export function GuardaSessao({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    api.eu().then(() => setOk(true)).catch(() => {});
  }, []);
  if (!ok) return <div className="min-h-dvh" aria-busy="true" />;
  return <>{children}</>;
}
