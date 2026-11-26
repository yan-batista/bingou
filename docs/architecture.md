# Bingou — Documento de Arquitetura Técnica

**Versão:** 1.0  
**Tipo:** Documento de arquitetura de software  
**Produto:** Bingou — Assistente inteligente de bingo

---

# 1. Visão geral do projeto

## 1.1. Objetivo

O Bingou é um webapp que automatiza a conferência de cartelas de bingo.

O usuário fotografa ou seleciona uma imagem de sua cartela. O sistema interpreta os números presentes na imagem, transforma a cartela em uma estrutura digital e acompanha automaticamente os números sorteados durante uma partida.

O usuário informa os números sorteados e o Bingou verifica se eles aparecem em alguma de suas cartelas, marcando automaticamente as ocorrências.

O objetivo principal é simplificar a experiência de jogar bingo, eliminando a necessidade de procurar manualmente cada número nas cartelas.

## 1.2. Princípios arquiteturais

A arquitetura deve seguir cinco princípios:

1. **Offline-first:** o aplicativo deve funcionar mesmo sem conexão com a internet.
2. **Persistência:** nenhuma informação da partida deve ser perdida por atualização da página, fechamento do navegador ou queda de conexão.
3. **Sincronização:** os dados locais devem ser sincronizados automaticamente com o servidor quando houver conexão.
4. **Privacidade:** as imagens das cartelas não são armazenadas (só servem para extrair os números); as informações das partidas devem ser armazenadas com segurança e removidas após 24 horas.
5. **Simplicidade:** o usuário deve conseguir começar uma partida com poucos passos.

# 2. Stack tecnológica

| Camada                | Tecnologia                          | Responsabilidade                          |
| --------------------- | ----------------------------------- | ----------------------------------------- |
| Frontend              | React                               | Interface                                 |
| Linguagem             | TypeScript                          | Tipagem e organização                     |
| Estilização           | Tailwind CSS                        | Design responsivo                         |
| Aplicação             | PWA                                 | Instalação e funcionamento offline        |
| Persistência local    | IndexedDB                           | Dados offline                            |
| Service Worker        | Workbox                             | Cache e recursos offline                  |
| Backend               | Supabase                            | Infraestrutura de backend                 |
| Banco de dados        | PostgreSQL                          | Partidas e cartelas                       |
| OCR                   | Tesseract.js ou visão computacional | Reconhecimento dos números                |
| Rotinas agendadas     | Supabase Cron                       | Limpeza automática                        |
| Processamento backend | Supabase Edge Functions             | Exclusão de partidas expiradas           |

A arquitetura deve manter a lógica de reconhecimento de cartelas independente da lógica de conferência dos números.

# 3. Arquitetura geral

O sistema terá duas camadas principais de persistência:

- Persistência local, utilizando IndexedDB.
- Persistência remota, utilizando Supabase.

O IndexedDB será a fonte de dados operacional durante uma partida. O Supabase será responsável pela persistência na nuvem e pela recuperação dos dados em outros acessos.

## 3.1. Diagrama arquitetural

```mermaid
flowchart TD
    A[Usuário] --> B[Bingou - React PWA]

    B --> C[Captura de imagem]
    B --> D[Gerenciador de partidas]
    B --> E[Motor de conferência]

    C --> F[OCR / Visão computacional]
    F --> G[Validação da cartela]

    G --> H[IndexedDB]
    D --> H
    E --> H

    H <--> I[Serviço de sincronização]
    I <--> J[Supabase]

    J --> K[PostgreSQL]

    M[Supabase Cron] --> N[Edge Function de limpeza]
    N --> K

    O[Service Worker] --> B
```

# 4. Funcionamento do cadastro de cartelas

## 4.1. Entrada da imagem

O usuário poderá adicionar cartelas de duas maneiras:

**Tirar foto:**

- Abrir a câmera traseira do celular.
- Fotografar a cartela.
- Visualizar a imagem.
- Confirmar ou refazer a fotografia.

**Selecionar imagem:**

- Abrir o seletor de arquivos.
- Selecionar uma imagem da galeria.
- Visualizar a imagem antes de processá-la.

A aplicação deverá utilizar a API de seleção de arquivos do navegador, com suporte ao atributo `capture` para sugerir a câmera traseira.

## 4.2. Processamento OCR

Após a captura, o sistema deverá:

1. Corrigir a orientação da imagem.
2. Aplicar melhorias de contraste e nitidez quando necessário.
3. Identificar a estrutura da cartela.
4. Identificar os números.
5. Mapear os números para suas respectivas posições.
6. Construir uma representação digital da cartela.
7. Solicitar confirmação do usuário.

A imagem é usada apenas para o OCR: ela é processada em memória e descartada, sem ser gravada no IndexedDB nem enviada ao servidor. Apenas a representação digital da cartela é guardada.

Na revisão ficam destacados os números lidos com baixa confiança, os repetidos e, em cartelas 5×5 de 75 bolas, os que fogem da faixa da coluna (B 1–15, I 16–30 etc.).

O reconhecimento não deve ser considerado definitivo sem validação.

O usuário poderá corrigir manualmente qualquer número identificado incorretamente.

## 4.3. Representação digital

Uma cartela reconhecida deverá ser armazenada como uma estrutura JSON.

Exemplo:

```json
{
  "id": "card-uuid",
  "rows": 5,
  "columns": 5,
  "numbers": [
    [1, 16, 31, 46, 61],
    [2, 17, 32, 47, 62],
    [3, 18, null, 48, 63],
    [4, 19, 34, 49, 64],
    [5, 20, 35, 50, 65]
  ]
}
```

A estrutura deve permitir diferentes formatos de cartela, pois as regras e dimensões podem variar entre modalidades de bingo.

`null` representa o espaço livre e conta como marcado em qualquer regra.

## 4.4. Partidas e rodadas

Uma partida (`game`) agrupa as cartelas e uma sequência de rodadas (`round`). Cada rodada tem sua própria regra de vitória e seus próprios números sorteados.

```typescript
type WinRule = "ROW_OR_COLUMN" | "DIAGONAL" | "FOUR_CORNERS" | "FULL_CARD";

interface Game {
  id: string;
}

interface Round {
  id: string;
  gameId: string;
  index: number; // 1, 2, 3...
  rule: WinRule; // pode ser trocada a qualquer momento
  status: "ACTIVE" | "FINISHED";
}
```

- O número de rodadas não é conhecido de antemão: não existe plano de rodadas na partida.
- Cada rodada é criada sob demanda (início da partida ou "Nova rodada") com a regra escolhida pelo usuário naquele momento.
- A regra fica gravada na própria rodada, então trocar a regra de uma rodada não altera as demais.
- As cartelas pertencem à partida e valem para todas as rodadas.

# 5. Motor de conferência

O motor de conferência é o núcleo funcional do Bingou.

Ele será responsável por verificar os números informados pelo usuário em todas as cartelas cadastradas na partida.

## 5.1. Fluxo de funcionamento

1. O usuário informa um número.
2. O sistema valida o número.
3. Verifica se ele já foi informado anteriormente na rodada atual.
4. Procura o número em todas as cartelas.
5. Marca todas as ocorrências encontradas.
6. Atualiza o progresso das cartelas.
7. Registra o número sorteado na rodada atual.
8. Avalia a regra de vitória da rodada em cada cartela.
9. Exibe o resultado ao usuário.

As marcações não são armazenadas na cartela: são derivadas de `cartela + números sorteados da rodada`. Assim, trocar de rodada ou de regra nunca exige migrar dados.

## 5.2. Exemplo de lógica

```typescript
function checkNumber(
  number: number,
  cards: BingoCard[],
  drawnNumbers: number[], // apenas os da rodada atual
) {
  if (drawnNumbers.includes(number)) {
    return {
      duplicate: true,
      matches: [],
    };
  }

  const matches = cards.flatMap((card) =>
    card.numbers.flatMap((row, rowIndex) =>
      row.flatMap((value, columnIndex) =>
        value === number
          ? [
              {
                cardId: card.id,
                row: rowIndex,
                column: columnIndex,
              },
            ]
          : [],
      ),
    ),
  );

  return {
    duplicate: false,
    matches,
  };
}
```

O resultado deve ser armazenado localmente antes de qualquer tentativa de sincronização com o servidor.

## 5.3. Regras de vitória

Cada regra é uma função pura que recebe a grade da cartela e os números sorteados da rodada. Adicionar uma nova regra significa adicionar uma entrada neste mapa, sem alterar o restante do motor.

```typescript
type Grid = (number | null)[][];

const isMarked = (value: number | null, drawn: Set<number>) =>
  value === null || drawn.has(value); // null = espaço livre

const WIN_RULES: Record<WinRule, (grid: Grid, drawn: Set<number>) => boolean> = {
  ROW_OR_COLUMN: (grid, drawn) =>
    grid.some((row) => row.every((v) => isMarked(v, drawn))) ||
    grid[0].some((_, c) => grid.every((row) => isMarked(row[c], drawn))),
  // só em cartelas quadradas
  DIAGONAL: (grid, drawn) =>
    grid.length > 1 &&
    grid.every((row) => row.length === grid.length) &&
    (grid.every((row, i) => isMarked(row[i], drawn)) ||
      grid.every((row, i) => isMarked(row[grid.length - 1 - i], drawn))),
  FOUR_CORNERS: (grid, drawn) =>
    grid.length > 0 &&
    [grid[0], grid[grid.length - 1]].every(
      (row) => isMarked(row[0], drawn) && isMarked(row[row.length - 1], drawn),
    ),
  FULL_CARD: (grid, drawn) =>
    grid.every((row) => row.every((v) => isMarked(v, drawn))),
};

function winningCards(cards: BingoCard[], round: Round, drawn: number[]) {
  const drawnSet = new Set(drawn);
  return cards.filter((card) => WIN_RULES[round.rule](card.numbers, drawnSet));
}
```

`winningCards` deve ser executada:

- Após cada número informado.
- Após desfazer um número.
- Após a troca da regra da rodada — uma cartela que não tinha batido em "Cartela cheia" pode bater imediatamente ao trocar para "Linha ou coluna", e vice-versa.

O motor nunca declara vitória sem consultar a regra da rodada atual.

## 5.4. Recursos adicionais

- Desfazer o último número informado na rodada atual.
- Exibir os últimos números sorteados.
- Identificar todas as cartelas que possuem determinado número.
- Exibir quantos números foram encontrados.
- Exibir a rodada atual e sua regra.
- Trocar a regra da rodada atual.
- Encerrar a rodada e iniciar a próxima.

A conferência deverá ser realizada no dispositivo, sem depender de chamadas ao backend.

# 6. Persistência local e funcionamento offline

## 6.1. IndexedDB

O IndexedDB será utilizado para manter os dados da partida no dispositivo.

Ele deverá armazenar:

- Identificação das partidas.
- Representação digital das cartelas.
- Rodadas e suas regras de vitória.
- Números sorteados de cada rodada.
- Progresso de cada cartela.
- Estado de sincronização.
- Data de criação e expiração.
- Operações pendentes de sincronização.

Sugestão de stores:

Há um único store, `games`, com a partida inteira (cartelas, rodadas e números) e a marca `synced`, que faz o papel de fila de sincronização. Os demais stores da tabela só serão criados se o envio por retrato deixar de bastar (§8.1).

| Store        | Conteúdo            |
| ------------ | ------------------- |
| games        | Partidas            |
| cards        | Cartelas            |
| rounds       | Rodadas e regras    |
| drawnNumbers | Números sorteados   |
| syncQueue    | Operações pendentes |

## 6.2. Service Worker

O Service Worker será responsável por disponibilizar os recursos necessários para abrir o Bingou sem internet.

Deverá armazenar em cache:

- Arquivos JavaScript.
- Arquivos CSS.
- Fontes.
- Ícones.
- Arquivos do OCR (worker, WASM e dicionário), servidos pelo próprio app, para cadastrar cartelas sem internet.
- Recursos estáticos.
- Página inicial da aplicação.

O cache de recursos estáticos deve ser separado do armazenamento das partidas.

O Service Worker não será responsável por armazenar os dados do jogo. Essa responsabilidade pertence ao IndexedDB.

## 6.3. Comportamento offline

Quando a conexão cair:

1. O Bingou continua acessível.
2. As cartelas são carregadas do IndexedDB.
3. O usuário continua informando números.
4. O motor de conferência funciona normalmente.
5. Os novos números são armazenados localmente.
6. As alterações ficam pendentes de sincronização.

Quando a conexão retornar:

1. O aplicativo identifica que está online.
2. Verifica as operações pendentes.
3. Envia as alterações para o Supabase.
4. Confirma as operações sincronizadas.
5. Atualiza o estado local.

O aplicativo não deve bloquear uma partida por falha de conexão.

# 7. Backend e banco de dados Supabase

O Supabase será responsável por manter a cópia remota dos dados.

## 7.1. Estrutura de tabelas

### games

Armazena as partidas.

| Campo      | Tipo        | Descrição                |
| ---------- | ----------- | ------------------------ |
| id         | UUID        | Identificador da partida |
| created_at | TIMESTAMPTZ | Data de criação          |
| expires_at | TIMESTAMPTZ | Data de expiração        |
| status     | TEXT        | Estado da partida        |
| owner_id   | UUID        | Usuário anônimo dono     |

### cards

Armazena as cartelas de cada partida.

| Campo      | Tipo        | Descrição                    |
| ---------- | ----------- | ---------------------------- |
| id         | UUID        | Identificador da cartela     |
| game_id    | UUID        | Referência à partida         |
| name       | TEXT        | Nome da cartela              |
| numbers    | JSONB       | Números reconhecidos         |
| created_at | TIMESTAMPTZ | Data de criação              |

### rounds

Armazena as rodadas de cada partida.

| Campo      | Tipo        | Descrição                                       |
| ---------- | ----------- | ----------------------------------------------- |
| id         | UUID        | Identificador da rodada                         |
| game_id    | UUID        | Referência à partida                            |
| index      | INTEGER     | Ordem da rodada na partida (1, 2, 3...)         |
| rule       | TEXT        | Regra de vitória (`ROW_OR_COLUMN`, `DIAGONAL`, `FOUR_CORNERS`, `FULL_CARD`) |
| status     | TEXT        | `ACTIVE` ou `FINISHED`                          |
| created_at | TIMESTAMPTZ | Data de criação                                 |

Deve existir uma restrição UNIQUE para `(game_id, index)`.

### drawn_numbers

Armazena os números sorteados de cada rodada.

| Campo      | Tipo        | Descrição            |
| ---------- | ----------- | -------------------- |
| id         | UUID        | Identificador        |
| game_id    | UUID        | Referência à partida |
| round_id   | UUID        | Referência à rodada  |
| number     | INTEGER     | Número sorteado      |
| position   | INTEGER     | Ordem de sorteio     |
| created_at | TIMESTAMPTZ | Data do registro     |

Deve existir uma restrição UNIQUE para `(round_id, number)`, impedindo duplicidade dentro da rodada. O mesmo número pode ser sorteado novamente em outra rodada.

`game_id` é mantido em `drawn_numbers` para simplificar a limpeza por partida.

### Estrutura de relacionamento

```mermaid
erDiagram
    GAMES ||--o{ CARDS : contains
    GAMES ||--o{ ROUNDS : contains
    ROUNDS ||--o{ DRAWN_NUMBERS : contains

    GAMES {
        uuid id PK
        timestamptz created_at
        timestamptz expires_at
        text status
        uuid owner_id
    }

    ROUNDS {
        uuid id PK
        uuid game_id FK
        integer index
        text rule
        text status
    }

    CARDS {
        uuid id PK
        uuid game_id FK
        text name
        jsonb numbers
    }

    DRAWN_NUMBERS {
        uuid id PK
        uuid game_id FK
        uuid round_id FK
        integer number
        integer position
        timestamptz created_at
    }
```

## 7.2. Rota de saúde

`GET /rest/v1/rpc/health` consulta o banco. O GitHub Actions a chama diariamente para o Supabase não pausar o projeto por inatividade.

---

# 8. Sincronização entre IndexedDB e Supabase

O sistema deverá implementar um serviço próprio de sincronização.

## 8.1. Estratégia

**Implementação atual (Fase 3):** cada partida alterada fica marcada como pendente no IndexedDB e é enviada inteira à função `save_game`, que substitui o conteúdo remoto numa transação (idempotente; desfazer, trocar regra e remover cartela não precisam de operação própria). Essa marca é a fila persistente. O envio ocorre após cada alteração, na reconexão, na abertura do app e ao voltar para ele; se falhar, é repetido com espera crescente (5 s até 1 min). A autenticação é anônima, e a RLS restringe cada partida ao seu dono.

A fila de operações descrita abaixo só será necessária se o envio por retrato deixar de bastar (por exemplo, a mesma partida editada em vários dispositivos).

Cada operação local deverá possuir:

- Identificador único.
- Identificador da partida.
- Tipo de operação.
- Data de criação.
- Estado de sincronização.

Exemplo:

```typescript
interface SyncOperation {
  id: string;
  gameId: string;
  type:
    | "CREATE_CARD"
    | "CREATE_ROUND"
    | "SET_ROUND_RULE"
    | "FINISH_ROUND"
    | "ADD_DRAWN_NUMBER";
  payload: unknown;
  createdAt: string;
  synced: boolean;
}
```

## 8.2. Garantia de consistência

Para evitar duplicidades:

- Utilizar UUIDs gerados no cliente.
- Implementar operações idempotentes.
- Utilizar restrições UNIQUE no banco.
- Não apagar operações pendentes antes da confirmação do servidor.
- Manter uma fila persistente no IndexedDB.

A sincronização deverá ser retomada automaticamente quando a conexão retornar e também quando o usuário abrir novamente o aplicativo.

Não depender exclusivamente de eventos de background do navegador, pois eles não são garantidos em todos os dispositivos.

## 8.3. Resolução de conflitos

Para partidas individuais, recomenda-se utilizar o histórico de operações como fonte de verdade.

Como os números sorteados são operações essencialmente aditivas, a sincronização pode utilizar inserções idempotentes.

Para desfazer um número, registrar uma operação explícita de remoção ou anulação, em vez de simplesmente apagar uma operação pendente sem controle.

A troca de regra (`SET_ROUND_RULE`) não é aditiva: em caso de conflito, prevalece a operação com `createdAt` mais recente para aquela rodada.

# 9. Política de exclusão automática após 24 horas

Uma das principais regras do Bingou será manter os dados temporários de uma partida por apenas 24 horas.

A política vale para os dados da partida no banco e no dispositivo.

## 9.1. Expiração

Ao criar uma partida:

```sql
expires_at = now() + interval '24 hours'
```

A data de expiração deve ser definida no servidor para evitar manipulação pelo relógio do dispositivo. `save_game` a define no primeiro envio e a devolve ao app. Uma partida que já recebeu essa data não é recriada depois de excluída.

## 9.2. Supabase Cron

Configurar uma rotina para executar a cada 15 minutos.

Responsabilidades:

1. Identificar partidas expiradas.
2. Excluir os registros das cartelas.
3. Excluir os números sorteados.
4. Excluir as rodadas.
5. Excluir a partida.

## 9.3. Edge Function de limpeza

A rotina chama a Edge Function `cleanup`, que executa `delete_expired_games`: um único `delete` em `games`, com cartelas, rodadas e números removidos em cascata na mesma transação. O Cron se autentica com um segredo gerado no Supabase Vault, conferido pela função no banco.

A execução deve ser protegida por autenticação interna, utilizando credenciais administrativas exclusivamente no backend.

É importante que a exclusão seja idempotente: se uma execução falhar parcialmente, uma nova execução deverá conseguir terminar o processo sem causar inconsistências.

Recomenda-se também registrar erros de exclusão e tentar novamente em execuções posteriores.

## 9.4. Exclusão local

O IndexedDB também deverá aplicar a política de expiração.

Ao abrir o aplicativo:

1. Verificar as partidas armazenadas localmente.
2. Identificar as partidas expiradas.
3. Excluir cartelas, rodadas e números associados.
4. Remover operações pendentes relacionadas às partidas expiradas.

A exclusão deverá ocorrer mesmo quando o dispositivo estiver offline.

Para isso, o aplicativo utilizará o horário de expiração recebido do servidor e armazenado localmente. Uma partida que nunca foi enviada expira 24 horas após a criação no aparelho. A verificação também ocorre ao voltar para o app.

## 9.5. Limites da política de exclusão

A exclusão após 24 horas se aplica aos dados operacionais do Bingou.

Ela não garante, por si só, a remoção imediata de eventuais cópias presentes em backups, logs técnicos ou sistemas de terceiros.

A política de retenção desses sistemas deverá ser considerada separadamente.

# 10. Segurança e privacidade

O sistema deverá seguir boas práticas de segurança.

Requisitos:

- Row Level Security (RLS).
- Políticas de acesso por partida e usuário, conforme o modelo de autenticação adotado.
- Não expor credenciais administrativas no frontend.
- Utilizar HTTPS.
- Proteger as Edge Functions.

Para um MVP sem cadastro, pode-se utilizar um identificador de sessão e tokens de acesso controlados pelo backend. Entretanto, UUIDs não devem ser considerados mecanismos de autenticação ou autorização.

A autorização de acesso às partidas deverá ser implementada explicitamente.

# 11. Experiência do usuário

O aplicativo será desenvolvido com abordagem mobile-first.

A interface deverá priorizar:

- Botões grandes.
- Contraste elevado.
- Tipografia legível.
- Navegação simples.
- Feedback visual imediato.
- Animações leves.
- Poucas etapas para iniciar uma partida.

## Telas principais

1. Tela inicial.
2. Cadastro de cartelas.
3. Captura de imagem.
4. Revisão da cartela reconhecida.
5. Tela principal da partida, com a rodada atual, sua regra e o seletor de regra.
6. Histórico de números sorteados.
7. Gerenciamento de cartelas.
8. Resultado e identificação de bingo.

A interface deverá exibir indicadores de conectividade e sincronização.

Exemplos:

- Online — sincronizado.
- Offline — seus dados estão salvos neste dispositivo.
- Sincronização pendente.
- Sincronização concluída.

# 12. Fluxo completo de uma partida

```mermaid
flowchart TD
    A[Usuário abre o Bingou] --> B[Criar partida]
    B --> C[Adicionar cartela]
    C --> D[Fotografar ou selecionar imagem]
    D --> E[Executar OCR]
    E --> F[Revisar números]
    F --> G[Confirmar cartela]
    G --> H[Salvar no IndexedDB]
    H --> I[Sincronizar com Supabase]
    I --> J[Escolher regra e iniciar rodada]
    J --> K[Informar número sorteado]
    K -.-> T[Trocar regra da rodada]
    T -.-> L
    K --> L[Conferir cartelas localmente]
    L --> M[Salvar resultado localmente]
    M --> N{Internet disponível?}
    N -->|Sim| O[Sincronizar]
    N -->|Não| P[Manter na fila local]
    O --> Q[Atualizar interface]
    P --> Q
    Q --> R{Bingo na regra da rodada?}
    R -->|Não| K
    R -->|Sim| S[Exibir Bingou!]
    S --> U{Nova rodada?}
    U -->|Sim| J
    U -->|Não| V[Encerrar partida]
```

# 13. Estratégia de desenvolvimento

O desenvolvimento deverá ser dividido em etapas.

## Fase 1 — MVP funcional

Prioridade máxima:

- Criar projeto React com TypeScript.
- Implementar identidade visual.
- Criar cadastro de partidas.
- Implementar captura e seleção de imagens.
- Implementar reconhecimento OCR.
- Permitir correção manual dos números.
- Criar motor de conferência.
- Permitir múltiplas cartelas.
- Implementar marcação automática.
- Implementar rodadas com regras "Linha ou coluna" e "Cartela cheia", com troca de regra a qualquer momento.

## Fase 2 — Persistência

- Criar projeto Supabase.
- Criar tabelas.
- Implementar IndexedDB.
- Persistir partidas localmente.
- Implementar sincronização.
- Garantir recuperação dos dados após atualização.

## Fase 3 — Offline-first

- Configurar PWA.
- Implementar Service Worker.
- Disponibilizar recursos estáticos offline.
- Implementar fila de sincronização (partidas pendentes, com nova tentativa).
- Testar queda e retorno da conexão.
- Garantir funcionamento integral da conferência offline.

## Fase 4 — Expiração e segurança

- Implementar expiração de 24 horas.
- Configurar Supabase Cron.
- Criar Edge Function de exclusão.
- Implementar limpeza local.
- Configurar RLS.
- Testar exclusões parciais e reexecuções.

## Fase 5 — Refinamento

- Melhorar precisão do OCR.
- Adicionar novas regras de vitória (diagonal, quatro cantos etc.).
- Adicionar efeitos sonoros.
- Melhorar animações.
- Histórico de partidas: fora do escopo (decidido não implementar).
- Otimizar desempenho.

# 14. Requisitos de aceitação

O MVP será considerado funcional quando atender aos seguintes critérios:

| Requisito          | Resultado esperado                                    |
| ------------------ | ----------------------------------------------------- |
| Captura de imagem  | Usuário consegue fotografar uma cartela               |
| Seleção de imagem  | Usuário consegue importar uma imagem                  |
| OCR                | Números são reconhecidos e podem ser corrigidos       |
| Múltiplas cartelas | Sistema acompanha várias cartelas                     |
| Conferência        | Números são marcados automaticamente                  |
| Duplicidade        | Números repetidos não são contabilizados na rodada    |
| Desfazer           | Usuário consegue desfazer o último número             |
| Rodadas            | Cada rodada tem sua regra e seus números sorteados    |
| Troca de regra     | Trocar a regra reavalia as cartelas imediatamente     |
| Persistência       | Atualizar a página não apaga a partida                |
| Offline            | Conferência funciona sem internet                     |
| Sincronização      | Dados pendentes são enviados quando a conexão retorna |
| Expiração          | Partidas são removidas após 24 horas                  |
| Segurança          | Dados não ficam publicamente acessíveis               |

# 15. Decisões arquiteturais finais

As seguintes decisões devem orientar a implementação:

1. O Bingou será um PWA, não um aplicativo nativo inicialmente.
2. O IndexedDB será responsável pela persistência operacional local.
3. O Supabase será responsável pela persistência remota.
4. O motor de conferência funcionará inteiramente no cliente.
5. O OCR será desacoplado do motor de conferência.
6. As alterações feitas offline ficam pendentes de forma persistente (partida marcada como não sincronizada) até a confirmação do servidor.
7. As imagens das cartelas não serão armazenadas: servem apenas para o OCR e são descartadas.
8. O Supabase Cron coordenará a limpeza automática.
9. Uma Edge Function realizará a exclusão dos registros relacionados.
10. A limpeza local será independente da limpeza remota.
11. A política de retenção será de 24 horas por partida.
12. Cada rodada guarda sua própria regra de vitória; as regras são funções puras registradas em um único mapa.
13. O sistema deverá ser desenvolvido inicialmente como MVP, priorizando confiabilidade e simplicidade.

---

# 16. Considerações finais

O Bingou deverá ser construído com uma arquitetura simples, escalável e preparada para funcionar em situações reais de uso, especialmente em ambientes onde a conexão com a internet pode ser instável.

O aspecto mais importante é garantir que o jogador nunca dependa de uma conexão ativa para conferir seus números.

A combinação de React, IndexedDB, PWA e Supabase oferece uma base sólida para isso.

A arquitetura também permite que o produto evolua futuramente para funcionalidades como contas de usuário, sincronização entre dispositivos, novas regras de vitória e estatísticas de partidas.

**Objetivo final:** o usuário fotografa suas cartelas, informa os números sorteados e deixa o Bingou cuidar de toda a conferência.

**Você joga. A gente confere!**
