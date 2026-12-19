"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/input";
import { api } from "@/lib/api";

export default function Entrar() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);
    try {
      const u = await api.entrar(email, senha);
      router.push(u?.papel === "ADMIN" || u?.equipe ? "/equipe/mesa" : "/parceiro");   // time da Carrera vai direto para a Mesa
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível entrar.");
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="gradiente-tecnologico px-6 pb-16 pt-14">
        <div className="mx-auto max-w-sm">
          <Marca claro />
          <p className="mt-6 text-2xl font-bold leading-snug text-white">
            Simule e acompanhe os pedidos dos seus clientes em um só lugar.
          </p>
        </div>
      </div>
      <div className="mx-auto -mt-8 w-full max-w-sm flex-1 px-4">
        <form onSubmit={enviar} className="space-y-4 rounded-2xl border border-borda bg-white p-5 shadow-sm">
          <h1 className="text-xl font-bold text-titulo">Entrar</h1>
          <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" inputMode="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@suaempresa.com.br" />
          <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required
            value={senha} onChange={(e) => setSenha(e.target.value)} erro={erro || undefined} />
          <Button type="submit" className="w-full" carregando={carregando}>Entrar</Button>
          <details className="text-center text-sm">
            <summary className="cursor-pointer font-medium text-marca hover:underline">Esqueci minha senha</summary>
            <p className="mt-2 text-texto/90">Peça um link de nova senha ao gestor da sua empresa ou ao time Carrera Carneiro.</p>
          </details>
        </form>
        <Link href="/cadastro/" className="mt-4 flex h-12 items-center justify-center rounded-xl border border-borda bg-white font-bold text-marca hover:bg-gelo">
          Quero ser parceiro
        </Link>
        <p className="mt-6 pb-8 text-center text-xs text-texto/80">
          Acesso exclusivo para parceiros cadastrados. Dúvidas? Fale com o time Carrera Carneiro.
        </p>
      </div>
    </main>
  );
}
