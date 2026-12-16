"use client";
// AUTOATENDIMENTO (16/12): mesma tela do parceiro, em modo cliente (CPF do link, rotas /api/cliente)
import Tela from "@/app/parceiro/pedido/analise/page";
import { ModoCliente } from "@/lib/fluxo";

export default function AnaliseCliente() {
  return <ModoCliente><div className="min-h-dvh pb-10"><Tela /></div></ModoCliente>;
}
