import { ComoFazer } from "@/components/como-fazer";

/** Passos depois do pedido, com o desbloqueio e a anuência no Meu INSS (16/12: parceiros esquecem). */
export function PassosDepoisDoPedido() {
  return (
    <div className="space-y-2 text-sm">
      <p className="font-bold text-titulo">Depois do pedido</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Nossa equipe valida os documentos</li>
        <li>O banco envia a proposta</li>
        <li>O cliente assina pelo celular</li>
        <li>Após a assinatura, o cliente faz o <strong>desbloqueio para empréstimo</strong> no aplicativo Meu INSS
          <ComoFazer tema="desbloqueio" className="mt-1.5" /></li>
        <li>Após desbloqueado, o cliente faz a <strong>anuência do contrato</strong> no aplicativo Meu INSS, em &ldquo;Confirmar Empréstimo&rdquo;
          <ComoFazer tema="anuencia" className="mt-1.5" /></li>
        <li>Valor cai na conta do cliente</li>
      </ol>
    </div>
  );
}
