# Bingou — Aplicativo inteligente de acompanhamento de cartelas de bingo

Crie um webapp responsivo chamado **Bingou**, um assistente inteligente para jogadores de bingo.

## 1. Conceito do produto

O Bingou permite que o usuário fotografe ou envie uma imagem de sua cartela de bingo. O aplicativo interpreta os números da cartela usando reconhecimento de imagem (OCR) e acompanha automaticamente os números sorteados.

O usuário só precisa informar os números que estão sendo sorteados. O Bingou verifica se cada número existe em alguma de suas cartelas e marca automaticamente os números correspondentes.

O objetivo é tornar a experiência de jogar bingo mais prática, evitando que o jogador precise ficar procurando manualmente os números em suas cartelas.

## 2. Identidade visual

Nome: Bingou

Personalidade:

- Brasileira, divertida e amigável.
- Moderna e tecnológica.
- Simples e acessível para pessoas de diferentes idades.
- Transmitir confiança e facilidade de uso.

Paleta sugerida:

- Roxo escuro: #5426A8
- Amarelo vibrante: #FFD447
- Laranja: #FF914D
- Branco: #FFFFFF
- Fundo claro: #F8F6FC
- Verde para acertos: #36B37E

Utilize tipografia arredondada, ícones simples, cantos arredondados e animações sutis.

O logotipo deve explorar a palavra "Bingou", com destaque para uma bolinha de bingo ou um elemento de cartela.

## 3. Tela inicial

Criar uma tela inicial com:

- Logo Bingou.
- Frase: "Você joga. A gente confere!"
- Botão principal: "Começar a jogar".
- Botão secundário: "Como funciona?"
- Uma ilustração divertida de cartelas e bolinhas de bingo.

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

Criar uma interface simples, que permita ao usuário informar os números sorteados.

Elementos:

- Campo numérico grande para inserir o número sorteado.
- Botão "Confirmar número".
- Alternativamente, permitir selecionar números em um teclado numérico personalizado.
- Exibir os últimos números sorteados.
- Exibir a quantidade de números já sorteados.
- Exibir todas as cartelas cadastradas.

Quando um número for informado:

1. Verificar se ele existe nas cartelas do usuário.
2. Marcar automaticamente todas as ocorrências desse número.
3. Destacar visualmente os números encontrados.
4. Atualizar o progresso das cartelas.
5. Mostrar uma confirmação visual e sonora opcional.

Exemplo de feedback:

- "Encontramos o número 42 na sua cartela!"
- "Você tem esse número em 2 cartelas."
- "Esse número não está em nenhuma das suas cartelas."

Impedir que números repetidos sejam contabilizados novamente.

## 6. Gerenciamento de cartelas

Permitir:

- Adicionar cartelas.
- Remover cartelas.
- Visualizar cartelas individualmente.
- Identificar facilmente quais cartelas possuem o número sorteado.
- Acompanhar o progresso de cada cartela.

## 7. Detecção de bingo

Criar uma funcionalidade que identifique quando uma cartela atingir uma condição de vitória.

A lógica de vitória deve ser configurável, pois diferentes modalidades de bingo podem utilizar regras diferentes.

Exibir uma animação especial quando uma cartela completar a condição configurada:

"BINGOU! 🎉"

Importante: não declarar vitória automaticamente sem considerar a regra de jogo selecionada.

## 8. Histórico

Permitir visualizar:

- Números já sorteados.
- Cartelas utilizadas na partida.
- Progresso da partida.
- Histórico de partidas anteriores.

## 9. Experiência do usuário

O aplicativo deve ser mobile-first, pois será utilizado principalmente em celulares durante partidas presenciais.

Priorizar:

- Botões grandes.
- Alto contraste.
- Textos legíveis.
- Poucos passos para iniciar uma partida.
- Interface intuitiva para pessoas que não têm familiaridade com tecnologia.

Salvar os dados da partida localmente para evitar perda de informações ao atualizar ou fechar a página.

## 10. Regras importantes

- O usuário pode ter várias cartelas na mesma partida.
- Um número sorteado pode aparecer em mais de uma cartela.
- Cada número deve ser contabilizado apenas uma vez.
- O usuário deve poder desfazer o último número informado.
- O reconhecimento por imagem precisa permitir correção manual.
- O aplicativo deve funcionar bem em telas pequenas.
- A interface deve ser inteiramente em português brasileiro.

**Entregue primeiro um MVP funcional**, com cadastro de cartelas por imagem, reconhecimento dos números, conferência automática e tela de acompanhamento da partida. Priorize o funcionamento real das funcionalidades antes de adicionar recursos secundários.
