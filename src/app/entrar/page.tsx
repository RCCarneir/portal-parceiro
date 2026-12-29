"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Calculator, Users } from "lucide-react";
import { MolduraPublica } from "@/components/moldura-publica";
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
    <MolduraPublica
      titulo="Simule e acompanhe os pedidos dos seus clientes em um só lugar."
      itens={[
        { icone: Calculator, titulo: "Simulação com todos os prazos", texto: "Consulte o benefício e compare as ofertas antes de pedir." },
        { icone: BarChart3, titulo: "Cada pedido até o pagamento", texto: "Veja o andamento, as pendências e o que falta do cliente." },
        { icone: Users, titulo: "Sua equipe com acesso próprio", texto: "Cada vendedor entra com o seu e-mail e senha." },
      ]}
      rodape={
        <>
          <Link href="/cadastro/" className="mt-4 flex h-12 items-center justify-center rounded-xl border border-borda bg-white font-bold text-marca hover:bg-gelo">
            Quero ser parceiro
          </Link>
          <p className="mt-6 pb-8 text-center text-xs text-texto/80 lg:pb-0">
            Acesso exclusivo para parceiros cadastrados. Dúvidas? Fale com o time Carrera Carneiro.
          </p>
        </>
      }
    >
      <form onSubmit={enviar} className="space-y-4">
        <h1 className="text-xl font-bold text-titulo lg:text-2xl">Entrar</h1>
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
    </MolduraPublica>
  );
}
