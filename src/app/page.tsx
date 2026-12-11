"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Porta de entrada única. Hoje só existe a área do parceiro; depois o login
 * leva cada perfil para a sua área: /parceiro, /cliente e /equipe.
 */
export default function Raiz() {
  const router = useRouter();
  useEffect(() => { router.replace("/entrar"); }, [router]);
  return null;
}
