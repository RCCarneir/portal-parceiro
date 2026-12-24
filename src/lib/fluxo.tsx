"use client";
/**
 * AUTOATENDIMENTO (16/12): as telas de simular e pedir são as mesmas do parceiro.
 * Dentro de /cliente elas rodam em "modo cliente": o CPF é o do link, as rotas da API são /api/cliente/*
 * e os links apontam para /cliente/...
 */
import { createContext, useContext } from "react";
import Link from "next/link";

const Ctx = createContext(false);

export function ModoCliente({ children }: { children: React.ReactNode }) {
  return <Ctx.Provider value={true}>{children}</Ctx.Provider>;
}

export const useModoCliente = () => useContext(Ctx);

/** /parceiro/simular -> /cliente/simular; /parceiro/pedido/... -> /cliente/pedido/...; pedidos -> área do cliente */
export function rotaFluxo(cliente: boolean, href: string) {
  if (!cliente) return href;
  if (href.startsWith("/parceiro/pedidos")) return "/cliente/";
  return href.replace(/^\/parceiro\//, "/cliente/");
}

export function useRota() {
  const c = useModoCliente();
  return (href: string) => rotaFluxo(c, href);
}

export function LinkFluxo(props: React.ComponentProps<typeof Link> & { href: string }) {
  const r = useRota();
  return <Link {...props} href={r(props.href)} />;
}

/** Usado pela camada de dados (chamadas acontecem só no navegador). */
export const naAreaDoCliente = () => typeof window !== "undefined" && window.location.pathname.startsWith("/cliente");
