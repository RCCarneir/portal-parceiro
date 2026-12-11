# Portal do Parceiro · Carrera Carneiro

Portal mobile-first para parceiros comerciais (clínicas, comércios) simularem e emitirem
pedidos de consignado INSS para seus clientes e acompanharem cada pedido até o pagamento.

**Fase atual:** telas navegáveis com dados de exemplo. Nenhuma tela fala com o motor CCFlow ainda.
Toda a troca de dados passa por `src/lib/api.ts`; na integração, só esse arquivo muda para
chamar as rotas `/api/portal/*` do motor (ver a especificação da fase 1).

## Telas

Um endereço só para todos os acessos: `/parceiro` (parceiros), `/cliente` (área do cliente, futura) e `/equipe` (time interno).


| Rota | Tela |
|---|---|
| `/` | Porta de entrada única: leva ao login |
| `/entrar` | Login por e-mail e senha (depois leva cada perfil à sua área) |
| `/parceiro` | Início: resumo do mês, pendências e últimos pedidos |
| `/parceiro/simular` | CPF e celular do cliente, autorização e todos os prazos |
| `/parceiro/pedido/novo?prazo=84` | Emitir pedido em 3 passos: dados do cliente, dados bancários, documentos |
| `/parceiro/pedidos` | Lista com busca e filtros |
| `/parceiro/pedidos/detalhe?p=CC-...` | Detalhe com o que falta, linha do tempo dos 8 status e documentos |
| `/equipe/parceiros` | Equipe: parceiros e agentes |

## Rodar

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # confere tipos e gera a versão de produção
```

## Identidade

Cores do guia Carrera Carneiro em `src/app/globals.css` (60% neutros, 30% azuis, 10% laranja).
O botão principal usa o laranja escuro `#C65C00` porque texto branco sobre `#F57808` não passa no
contraste mínimo de leitura. Logos em `public/marca/`.

## Privacidade

CPF nunca aparece inteiro na tela (`cpfOculto`). Os dados em `src/lib/mock.ts` são inventados.
