"use client";
// AUTOATENDIMENTO (16/12): mesma tela do parceiro, em modo cliente (CPF do link, rotas /api/cliente)
import Tela from "@/app/parceiro/pedido/novo/page";
import { ModoCliente } from "@/lib/fluxo";

export default function EmitirPedidoCliente() {
  return <ModoCliente><div className="min-h-dvh pb-10"><Tela /></div></ModoCliente>;
}
