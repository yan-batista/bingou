# Bingou — Aplicativo inteligente de acompanhamento de cartelas de bingo

Crie um webapp responsivo chamado **Bingou**, um assistente inteligente para jogadores de bingo.

## 1. Conceito do produto

O Bingou permite que o usuário fotografe ou envie uma imagem de sua cartela de bingo. O aplicativo interpreta os números da cartela usando reconhecimento de imagem (OCR) e acompanha automaticamente os números sorteados.

O usuário só precisa informar os números que estão sendo sorteados. O Bingou verifica se cada número existe em alguma de suas cartelas e marca automaticamente os números correspondentes.

O objetivo é tornar a experiência de jogar bingo mais prática, evitando que o jogador precise ficar procurando manualmente os números em suas cartelas.

## 2. Identidade visual

Nome: Bingou

Personalidade:

- Brasileira, divertida e amigável, com cara de antigamente.
- Inspirada na Tropicália: a capa de um LP de 1968.
- Simples e acessível para pessoas de diferentes idades.
- Transmitir confiança e facilidade de uso.

Paleta (poucas cores, chapadas):

- Verde mata (fundo): #12573A
- Amarelo gema (ação e acerto): #F5C22B
- Creme (papel das cartelas e painéis): #FBF3DC
- Tinta (contornos e texto): #17130F
- Urucum (só alfinetes, exclusões e alertas): #B92F1B

Tipografia: Shrikhand nos títulos e Archivo nos textos e números. Contornos grossos, sombras chapadas e animações curtas.

O número marcado recebe um **alfinete** no canto, sem cobrir o número. O último número sorteado aparece no rótulo de um **disco de vinil**.

O logotipo é a palavra "Bingou" em Shrikhand amarelo; o ícone é um disco com um alfinete.

## 3. Tela inicial

Criar uma tela inicial com:

- Logo Bingou.
- Frase: "Você joga. A gente confere!"
- Botão principal: "Começar a jogar".
- Botão secundário: "Como funciona?"
- Uma ilustração de um disco saindo de uma capa em forma de cartela.

## 4. Cadastro de cartelas

O usuário deve conseguir adicionar uma ou várias cartelas.

Disponibilizar duas opções:

**Opção A — Tirar foto**

- Abrir a câmera do celular.
- Permitir fotografar a cartela.
- Exibir uma prévia da imagem.

**Opção B — Escolher imagem**

- Abrir a galeria de imagens ou seletor de arquivos.
- Permitir selecionar uma imagem existente.

Após selecionar a imagem:

- Exibir a cartela na tela.
- Utilizar OCR ou visão computacional para identificar os números.
- Interpretar os números e suas posições na cartela.
- Exibir uma representação digital da cartela.
- Permitir que o usuário corrija manualmente números identificados incorretamente.
- Salvar a cartela para utilização durante a partida.

Não considerar a cartela pronta até que o usuário possa confirmar os números reconhecidos.

## 5. Tela de jogo

Esta é a principal funcionalidade do aplicativo.

As cartelas são a visualização principal da tela de jogo. Todo o resto fica fora do caminho.

Elementos:

- **Cabeçalho compacto:** rodada atual, regra em vigor (ex.: "Rodada 2 — Linha ou coluna"), quantidade de números sorteados e o último número.
- **Cartelas em carrossel:** uma cartela grande por vez, com deslize lateral, indicador de posição e barra de progresso. Ao informar um número, o carrossel vai até a cartela que o contém; num BINGOU!, até a cartela vencedora.
- **Visão "Ver todas":** grade com todas as cartelas em miniatura, mostrando quanto de cada uma está preenchido (porcentagem e barra). Tocar numa cartela volta ao carrossel nela.
- **Mensagens como toast discreto no topo:** número encontrado, não encontrado, repetido e BINGOU!. Somem sozinhos.
- **Menu inferior fixo** com três ações:
  - **Histórico:** números sorteados na rodada e "Desfazer último".
  - **+ Número (botão central, em destaque):** campo numérico grande, já com foco, que abre o teclado numérico do próprio aparelho; Enter ou OK confirma.
  - **Regra:** trocar a regra da rodada atual, iniciar uma "Nova rodada" (que pergunta a regra e zera os números sorteados) e gerenciar cartelas.

Quando um número for informado:

1. Verificar se ele existe nas cartelas do usuário.
2. Marcar automaticamente todas as ocorrências desse número.
3. Destacar visualmente os números encontrados.
4. Atualizar o progresso das cartelas.
5. Mostrar uma confirmação visual e sonora (os sons podem ser desligados no menu Regra).

Exemplo de feedback:

- "Encontramos o número 42 na sua cartela!"
- "Você tem esse número em 2 cartelas."
- "Esse número não está em nenhuma das suas cartelas."

Impedir que números repetidos sejam contabilizados novamente dentro da mesma rodada.

## 6. Gerenciamento de cartelas

Permitir:

- Adicionar cartelas.
- Remover cartelas.
- Visualizar cartelas individualmente.
- Identificar facilmente quais cartelas possuem o número sorteado.
- Acompanhar o progresso de cada cartela.

## 7. Rodadas e regras de vitória

Uma partida é composta por várias rodadas, e cada rodada pode ter uma regra de vitória diferente. O jogador normalmente não sabe de antemão quantas rodadas haverá nem a regra de cada uma: quem comanda o bingo anuncia a regra no início de cada rodada.

Exemplo de partida que acabou tendo 5 rodadas:

| Rodada | Regra            | Condição de vitória                                     |
| ------ | ---------------- | ------------------------------------------------------- |
| 1      | Linha ou coluna  | Completar qualquer linha ou coluna inteira da cartela   |
| 2      | Linha ou coluna  | Completar qualquer linha ou coluna inteira da cartela   |
| 3      | Linha ou coluna  | Completar qualquer linha ou coluna inteira da cartela   |
| 4      | Cartela cheia    | Marcar todos os números da cartela                      |
| 5      | Cartela cheia    | Marcar todos os números da cartela                      |

Requisitos:

- Não há configuração de rodadas ao criar a partida: o número de rodadas é aberto.
- Ao iniciar a partida e a cada "Nova rodada", o usuário escolhe a regra daquela rodada ("Linha ou coluna", "Diagonal", "Quatro cantos" ou "Cartela cheia").
- Iniciar uma nova rodada sem que nenhuma cartela tenha batido é permitido, com um aviso de que os números sorteados serão zerados.
- A qualquer momento, o usuário pode trocar a regra da rodada atual, pois quem comanda o bingo pode mudar a regra na hora.
- Ao trocar a regra, as cartelas são reavaliadas imediatamente com os números já sorteados na rodada.
- Cada rodada tem seus próprios números sorteados; ao iniciar uma nova rodada, as marcações são zeradas.
- As cartelas cadastradas continuam valendo para todas as rodadas da partida.
- O espaço livre (centro da cartela, quando existir) conta como marcado.
- "Diagonal": completar uma das duas diagonais (só em cartelas quadradas). "Quatro cantos": marcar os quatro cantos.
- Novas regras devem poder ser adicionadas sem mudar o restante do aplicativo.

## 8. Detecção de bingo

Criar uma funcionalidade que identifique quando uma cartela atingir a condição de vitória da regra da rodada atual.

Exibir uma animação especial quando uma cartela completar a condição configurada:

"BINGOU! 🎉"

Importante: não declarar vitória automaticamente sem considerar a regra de jogo selecionada.

## 9. Histórico

Permitir visualizar:

- Números já sorteados em cada rodada.
- Regra de cada rodada e quais cartelas bateram.
- Cartelas utilizadas na partida.
- Progresso da partida.
- Histórico de partidas anteriores.

## 10. Experiência do usuário

O aplicativo deve ser mobile-first, pois será utilizado principalmente em celulares durante partidas presenciais.

Priorizar:

- Botões grandes.
- Alto contraste.
- Textos legíveis.
- Poucos passos para iniciar uma partida.
- Interface intuitiva para pessoas que não têm familiaridade com tecnologia.

Salvar os dados da partida localmente para evitar perda de informações ao atualizar ou fechar a página.

## 11. Regras importantes

- O usuário pode ter várias cartelas na mesma partida.
- Um número sorteado pode aparecer em mais de uma cartela.
- Cada número deve ser contabilizado apenas uma vez por rodada.
- O usuário deve poder desfazer o último número informado na rodada atual.
- Cada rodada pode ter uma regra de vitória diferente, e o usuário pode trocá-la a qualquer momento.
- O reconhecimento por imagem precisa permitir correção manual.
- O aplicativo deve funcionar bem em telas pequenas.
- A interface deve ser inteiramente em português brasileiro.

**Entregue primeiro um MVP funcional**, com cadastro de cartelas por imagem, reconhecimento dos números, conferência automática, rodadas com regras "Linha ou coluna" e "Cartela cheia" e tela de acompanhamento da partida. Priorize o funcionamento real das funcionalidades antes de adicionar recursos secundários.
