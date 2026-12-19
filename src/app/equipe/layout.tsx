import { GuardaSessao } from "@/components/guarda-sessao";

export default function LayoutEquipe({ children }: { children: React.ReactNode }) {
  return <GuardaSessao>{children}</GuardaSessao>;
}
