"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * Confere a sessão ao abrir a área logada. Sem sessão (401), a camada de dados já leva para /entrar.
 * Se a conferência falhar por outro motivo (rede, motor reiniciando, redirecionamento em cache), a tela
 * não fica em branco: avisa e tenta de novo sozinha a cada 5 s.
 */
export function GuardaSessao({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  const [falhou, setFalhou] = useState(0);
  useEffect(() => {
    if (ok) return;
    let vivo = true;
    const t = setTimeout(() => {
      api.eu().then(() => vivo && setOk(true)).catch(() => vivo && setFalhou((n) => n + 1));
    }, falhou ? 5000 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [ok, falhou]);
  if (ok) return <>{children}</>;
  if (!falhou) return <div className="min-h-dvh" aria-busy="true" />;
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="max-w-md space-y-3 rounded-2xl border border-borda bg-white p-5 text-center">
        <p className="font-semibold text-titulo">Não consegui falar com o servidor agora.</p>
        <p className="text-sm">Tentando de novo sozinho a cada 5 segundos ({falhou}ª tentativa). Se não voltar, limpe os dados deste site no navegador ou abra numa janela anônima.</p>
        <button type="button" onClick={() => window.location.reload()} className="h-10 rounded-xl bg-marca px-4 text-sm font-semibold text-white">Recarregar</button>
      </div>
    </div>
  );
}
