<div align="center">

<img src="resources/icon.png" width="88" alt="Ícone da monia" />

# monia

[![CI](https://github.com/lucasstampini/monia/actions/workflows/ci.yml/badge.svg)](https://github.com/lucasstampini/monia/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

**money + IA, no seu computador.**

Veja para onde vai o seu dinheiro, quanto vem na próxima fatura e onde dá para economizar.
A IA roda na sua máquina com o Ollama, então seus gastos não saem do computador.

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png" />
  <img src="docs/screenshot-light.png" alt="Painel da monia com gasto do mês, próxima fatura e o Panorama do mês gerado pela IA" width="100%" />
</picture>

<sub>Print com dados fictícios.</sub>

</div>

## O que faz

- **Painel do mês**: quanto você gastou, comparado com a sua média, e o gasto por categoria e por mês.
- **Próxima fatura**: lançado + parcelas que faltam + assinaturas, para as próximas faturas.
- **Panorama do mês com IA**: o app calcula sobra, categorias que cresceram, assinaturas, parcelas e reserva, e a IA transforma em dicas com um próximo passo. Dica que cita número fora do resumo é descartada.
- **Onde dá para economizar**: hábitos frequentes (delivery, corridas), categorias que cresceram e assinaturas.
- **Categorização automática**: primeiro por regras, depois pela IA no que sobrar. Corrigir a categoria de uma transação cria uma regra nova.
- **Parcelas**: detecta "3/10" e "PARC 03/10" e projeta as próximas faturas.
- **Investimentos**: alocação por classe, rentabilidade e vencimentos.
- **Open Finance**: sincroniza contas e cartões pelo [Meu Pluggy](https://meu.pluggy.ai), gratuito para uso pessoal.

## Privacidade

- Os dados ficam num banco SQLite no seu computador.
- Com o Ollama, a IA roda localmente. Nada vai para a nuvem.
- Se você escolher o Gemini, só saem descrição, valor e data (para categorizar) ou números agregados (para as dicas). Antes de enviar, o app tira CPF, CNPJ, e-mail, números longos e o nome de quem está do outro lado de uma transferência.
- Senhas e chaves são cifradas pelo sistema (`safeStorage` do Electron) e ficam só no processo principal.

## Instalação do zero

### 1. Requisitos

| O quê | Para quê | Windows (PowerShell) |
| --- | --- | --- |
| [Git](https://git-scm.com) | clonar o repositório | `winget install Git.Git` |
| [Node.js](https://nodejs.org) 22 ou mais novo | rodar e compilar o app | `winget install OpenJS.NodeJS.LTS` |
| [Ollama](https://ollama.com) | IA local (opcional, mas recomendado) | `winget install Ollama.Ollama` |

No macOS e no Linux, instale os mesmos três pelo site de cada um ou pelo gerenciador de pacotes. Depois de instalar, feche e abra o terminal de novo para ele achar os comandos.

### 2. Baixar e instalar

```bash
git clone https://github.com/lucasstampini/monia.git
cd monia
npm install
```

O `npm install` também baixa o Electron e prepara o `better-sqlite3` para ele. Demora alguns minutos na primeira vez.

### 3. Baixar o modelo de IA

Com o Ollama instalado (ele fica aberto na bandeja do sistema):

```bash
ollama pull llama3.2
```

O `llama3.2` (3B) roda bem na maioria dos computadores. Se a sua placa de vídeo tiver memória sobrando, modelos de 7B a 8B costumam acertar mais em português.

### 4. Abrir o app

```bash
npm run dev
```

### 5. Configurar no app

1. Abra **Configurações**.
2. Em **IA**, escolha **Ollama** como provedor. Deixe o modelo vazio para usar o `llama3.2`.
3. Clique em **Testar conexão**. Ele confere se o Ollama está aberto e se o modelo está baixado.
4. Em **Open Finance (Meu Pluggy)**, cole as credenciais. O passo a passo está em [Conectar seus bancos](#conectar-seus-bancos-pluggy).
5. Clique em **Salvar** e depois em **Sincronizar**, no canto inferior da barra lateral.
6. No **Painel**, clique em **Gerar** no Panorama do mês.

Sem o Pluggy configurado o app abre vazio, porque hoje os dados chegam só pelo Open Finance. O teste de conexão da IA funciona mesmo assim.

### Deu problema?

| Sintoma | O que fazer |
| --- | --- |
| `npm install` falha ao compilar o `better-sqlite3` no Windows | Instale o [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) com "Desenvolvimento para desktop com C++" e rode `npm install` de novo. |
| **Testar conexão** diz que o Ollama não respondeu | Abra o Ollama (ou rode `ollama serve`) e confira o endereço `http://localhost:11434`. |
| **Testar conexão** diz que o modelo não está instalado | Rode `ollama pull` com o nome que aparece em **Modelo**. |
| A IA demora muito na primeira vez | Normal: o Ollama carrega o modelo na memória. As próximas respostas são mais rápidas. |
| A sincronização falhou | A janela de sincronização tem um botão que abre a pasta de logs. |

## Conectar seus bancos (Pluggy)

O monia lê seus bancos pelo [Meu Pluggy](https://meu.pluggy.ai), gratuito para uso pessoal. São duas contas: o **Meu Pluggy**, onde você conecta os bancos, e o **Pluggy Dashboard**, que dá as credenciais para o app ler esses dados.

1. **Conecte seus bancos no Meu Pluggy.** Crie a conta em [meu.pluggy.ai](https://meu.pluggy.ai), clique para conectar, escolha a instituição e autorize pelo Open Finance. Repita para cada banco.
2. **Crie a conta no Pluggy Dashboard.** Em [dashboard.pluggy.ai](https://dashboard.pluggy.ai), crie a conta e um time. O Dashboard vai mostrar um aviso de "teste de 15 dias": ele vale para a API comercial e não limita o uso pessoal pelo Meu Pluggy, que é gratuito e sem prazo.
3. **Crie uma aplicação e copie as credenciais.** Em **Applications**, crie uma aplicação de desenvolvimento. Copie o **Client ID** e o **Client Secret**. Guarde o secret como uma senha; o botão *Refresh Secret* gera outro e invalida o antigo.
4. **Ligue o Meu Pluggy à aplicação.** Na página da aplicação, clique em **Ir para Demo**. Escolha o conector **MeuPluggy** e autorize com a sua conta do Meu Pluggy. Faça uma autorização **por banco** conectado no passo 1.
5. **Copie os Item IDs.** Ainda no Demo, cada autorização aparece como um item conectado. No menu de cada item, use **Copiar Item ID**. Um banco = um Item ID.
6. **Preencha no monia.** Em **Configurações > Open Finance**, cole o Client ID, o Client Secret e os Item IDs (um por linha). Salve e clique em **Sincronizar**.

Bom saber:

- O plano gratuito permite até 5 conexões ativas, todas do mesmo titular.
- O Meu Pluggy atualiza os dados uma vez por dia; sincronizar várias vezes no mesmo dia não traz nada novo.
- O consentimento do Open Finance vale 12 meses. Se ele expirar ou você revogar, o Item ID para de funcionar: reconecte no Meu Pluggy, autorize de novo no Demo e troque o Item ID no monia.
- Dúvidas sobre o fluxo do Pluggy: [página do Meu Pluggy](https://www.pluggy.ai/meu-pluggy), [repositório](https://github.com/pluggyai/meu-pluggy) e [documentação](https://docs.pluggy.ai).

## Instalar como app

Para usar sem `npm run dev`:

```bash
npm install
npm run app:install
```

O comando gera o build de produção e instala o app no sistema:

| Sistema | O que acontece | Onde abrir |
| --- | --- | --- |
| Windows | roda o instalador em modo silencioso (por usuário, sem pedir admin) | Menu Iniciar ou atalho na Área de Trabalho |
| macOS | copia o `monia.app` para `/Applications` | Launchpad ou Spotlight |
| Linux | copia o AppImage para `~/Applications` | executando o `monia.AppImage` |

Para atualizar, rode o comando de novo. Os dados ficam fora da pasta do app (`%APPDATA%\analise-de-gastos` no Windows, `~/Library/Application Support/analise-de-gastos` no macOS, `~/.config/analise-de-gastos` no Linux), então reinstalar não apaga nada.

> Sem assinatura de código: no macOS, abra a primeira vez com clique direito > **Abrir**.

## Comandos

```bash
npm run dev          # app em modo desenvolvimento
npm run build        # build de produção
npm run test         # testes Vitest (funções puras)
npm run test:db      # testes de integração com SQLite, no Node do Electron
npm run typecheck    # tsc nos projetos node e web
npm run db:generate  # gera migration a partir do schema Drizzle
npm run dist         # empacota com electron-builder (instalador em dist/)
npm run app:install  # empacota e instala o app no sistema
```

> `better-sqlite3` é compilado para o ABI do Electron, não do Node do sistema. Por isso os testes que tocam o banco ficam em `*.db.test.ts` e rodam via `npm run test:db`.

## Stack

Electron (`electron-vite`) · TypeScript estrito · React · Tailwind · Framer Motion · SQLite (`better-sqlite3`) + Drizzle ORM · Zod · Recharts · Vitest

## Arquitetura

```
src/
  main/            # processo principal: único lugar com acesso a DB, rede e segredos
    db/            # schema Drizzle, conexão, queries
    ingestion/     # adaptadores de fonte (hoje: Pluggy)
    pipeline/      # normalize, dedup, installments, categorize, projeção...
    ai/            # cliente LLM + implementações (Ollama, Gemini)
    ipc/           # handlers IPC expostos ao renderer
  preload/         # contextBridge com API tipada
  renderer/        # UI React (nunca acessa DB ou segredos)
  shared/          # tipos e contratos IPC compartilhados
```

Fluxo de uma transação:

```
Fonte (Pluggy)
  -> adaptador converte para RawTransaction
  -> normalize (descrição limpa, valor em centavos, data)
  -> dedup (hash de data + valor + descrição normalizada)
  -> installments (detecta parcelas)
  -> categorize (regras -> IA -> "Sem categoria")
  -> persiste
```

Todo adaptador implementa a mesma interface; o pipeline não sabe de onde a transação veio.

## Princípios

- Dinheiro é inteiro em centavos, nunca `float`. Gasto é negativo, crédito é positivo.
- Datas em ISO (`YYYY-MM-DD`, fuso `America/Sao_Paulo`). Data da compra e mês da fatura são campos diferentes.
- Electron com `contextIsolation`, `sandbox`, sem `nodeIntegration`.
- Para a IA, só descrição normalizada, valor e data saem da máquina. Resposta validada com Zod; se falhar, a transação fica "Sem categoria".
- Sincronizar de novo não duplica nada.

## Roadmap

- [x] Scaffold Electron + SQLite + tabela de transações
- [x] Categorias, regras e painel
- [x] Integração Pluggy
- [x] Categorização por IA com anonimização
- [x] Parcelas, projeção de faturas e assinaturas recorrentes
- [ ] Import de PDF de fatura com extração por LLM

## Licença

[MIT](LICENSE). Pode usar, modificar e distribuir, mantendo o aviso de copyright.
