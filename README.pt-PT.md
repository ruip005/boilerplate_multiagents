# MADE — Multi-Agent Development Engine

> Boilerplate local-first para coordenar Antigravity, Claude Code e futuros agentes de programação através de uma fila partilhada, Advisor, routing de modelos, escalonamento, skills, hooks e workflows GitHub.

**Estado:** starter boilerplate v0.1.0. O orquestrador, a fila local, routing determinístico, adaptadores CLI, MCP, locks, hooks, templates GitHub e testes estão implementados. Para executar modelos reais precisas de instalar e autenticar `agy` e/ou `claude` na tua máquina.

## O que inclui

- **Orquestrador externo:** CLI `made` controla IDs, estados, routing, locks, tentativas, artifacts e revisão.
- **Fila partilhada:** `.agents/tasks/` é a fonte de verdade para Antigravity e Claude Code.
- **Model Advisor:** análise opcional com LLM, além da triagem heurística determinística.
- **Model router:** Hydrogen → Neon → Carbon, com níveis diferentes por provider.
- **Escalonamento:** sobe de nível quando o agente devolve `MADE_STATUS: ESCALATE`, o processo falha ou falta o marcador `MADE_STATUS: COMPLETE`, dentro do limite configurado.
- **Adaptadores:** Antigravity CLI (`agy`) e Claude Code CLI (`claude`), incluindo wrapper PowerShell para shims `.cmd` no Windows.
- **MCP:** as duas IDEs podem criar, listar, consultar, encaminhar e executar tarefas pela mesma fila.
- **Agentes especializados:** Advisor, Researcher, Architect, Implementer, Tester e Reviewer.
- **Skills:** task-intake, task-planning, code-review, security-review, testing e GitHub issue authoring.
- **Hooks de segurança:** guardrails para comandos destrutivos selecionados, paths sensíveis e registo de eventos.
- **GitHub:** templates de bug, feature, tarefa de agente e Pull Request, mais CI.
- **Sem dependências npm de runtime:** usa APIs nativas do Node.js.

## Arquitetura

```text
Antigravity ─┐                           ┌─ Hydrogen / Neon / Carbon
             ├─ MCP ─┐                   │
Claude Code ─┘       │                   │
                     v                   v
              .agents/tasks/  <──>  MADE Router / Advisor
                     │                   │
                     └──────────┬────────┘
                                v
                     agy CLI / claude CLI
                                │
                                v
                      Tentativas + artifacts
                                │
                                v
                       Reviewer independente
                                │
                       APPROVED / CHANGES
```

O MCP é apenas a entrada local das IDEs. O orquestrador externo continua a ser o responsável pelo ciclo de vida da tarefa. Não existem duas filas nem duas implementações do workflow.

## Requisitos

- Node.js 20.11 ou superior.
- Antigravity CLI (`agy`) e/ou Claude Code CLI (`claude`), instalados e autenticados.
- Os comandos devem estar no `PATH`, ou configurados em `made.config.json`.
- Um checkout local partilhado pelo Antigravity e Claude Code.

## Instalação rápida

```bash
npm install
npm run doctor
npm test
```

Autentica os CLIs antes de execução headless e confirma a disponibilidade:

```bash
agy --version
agy models
claude --version
```

Os nomes exatos dos modelos dependem da versão do CLI, da conta e da disponibilidade do plano. Confirma `agy models` e ajusta os IDs em `made.config.json` se necessário.

## Configurar Antigravity e Claude Code

Abre a mesma pasta do projeto nas duas IDEs.

- Antigravity: `.agents/AGENTS.md`, `.agents/agents/`, `.agents/skills/`, `.agents/hooks.json` e `.agents/mcp_config.json`.
- Claude Code: `AGENTS.md`, `CLAUDE.md`, `.claude/agents/`, `.claude/skills/`, `.claude/settings.json` e `.mcp.json`.

Aprova o servidor MCP `made` quando cada IDE pedir autorização para utilizar o servidor do projeto. Depois disso, ambas podem usar as ferramentas `made_task_*` e consultar a mesma fila.

## Primeiro workflow

### Criar tarefa

```bash
npm run made -- task create "Implementar endpoint de saúde" \
  --description "Adicionar GET /health e testes focados." \
  --priority medium
```

O comando devolve um ID `MADE-...`. Também podes criar a tarefa diretamente na IDE através da ferramenta MCP `made_task_create`.

### Consultar e escolher modelo

```bash
npm run made -- task list
npm run made -- task show MADE-...
npm run made -- route MADE-...
```

Para pedir uma análise adicional ao LLM Advisor:

```bash
npm run made -- advise MADE-...
npm run made -- route MADE-... --advisor
```

O Advisor é uma chamada de modelo separada. A classificação determinística não consome uma chamada adicional.

### Pré-visualizar e executar

```bash
npm run made -- run MADE-... --dry-run
npm run made -- run MADE-... --advisor
```

`--dry-run` mostra o provider/modelo/argumentos sem lançar o agente. Uma execução real pode editar ficheiros e consumir utilização da tua conta.

### Rever

```bash
npm run made -- review MADE-...
```

A implementação termina em `review`, não em `completed`. Só um reviewer independente que devolva `MADE_REVIEW: APPROVED` move automaticamente a tarefa para `completed`. Se forem necessárias alterações:

```bash
npm run made -- task reopen MADE-... --note "Corrigir findings do reviewer"
```

A tarefa regressa a `ready`; as tentativas e artifacts anteriores são preservados.

## Model routing

| Nível MADE | Antigravity (exemplo) | Claude Code (exemplo) | Utilização típica |
|---|---|---|---|
| Hydrogen | `gemini-4-hydrogen-medium` | `haiku` | Pesquisa rápida, documentação, correções pequenas |
| Neon | `gemini-4-neon-high` | `sonnet` | Features normais, APIs, integrações e testes |
| Carbon | `gemini-4-carbon-high` | `opus` | Arquitetura, debugging difícil, refactors complexos |

Os IDs são configuráveis. Os nomes Hydrogen/Neon/Carbon são tiers internos do MADE, não uma promessa de equivalência entre fornecedores.

Palavras-chave de risco crítico — por exemplo autenticação, autorização, RLS, isolamento multi-tenant, criptografia, pagamentos, produção ou perda de dados — e prioridade `critical` forçam Carbon por defeito. Um override manual não pode baixar uma tarefa crítica para Hydrogen ou Neon.

O escalonamento sobe um nível de cada vez e respeita `routing.maxEscalations`. A última camada não se repete indefinidamente.

## Ferramentas MCP

Ambas as IDEs recebem o mesmo conjunto de ferramentas:

- `made_task_create`
- `made_task_list`
- `made_task_show`
- `made_task_advise`
- `made_task_route`
- `made_task_run`
- `made_task_review`
- `made_task_reopen`

`made_task_route` faz apenas routing. `made_task_run` lança um provider headless e pode alterar o repositório. `made_task_advise` consome uma chamada de modelo separada. `made_task_run` tem limite local predefinido de 30 minutos, configurável com `MADE_MCP_MAX_RUNTIME_MS`. O timeout do servidor está preparado para 31 minutos no Antigravity e no Claude Code.

O skill `task-intake` ajuda as IDEs a criar tarefas apenas para trabalho de repositório e tem uma proteção contra recursão: quando um processo headless recebe um ID MADE atribuído, não deve voltar a criar ou lançar outra tarefa.

## Estrutura principal

```text
.agents/
  agents/                 agentes especializados para Antigravity
  skills/                 skills portáveis
  hooks/                  handlers de hooks
  hooks.json              hooks Antigravity
  mcp_config.json         config MCP Antigravity
  tasks/                  fila, locks e artifacts
  shared/                 contexto e decisões partilhadas
.claude/
  agents/                 subagentes Claude Code
  skills/                 cópias das skills
  settings.json           hooks Claude Code
.github/
  ISSUE_TEMPLATE/         bug, feature e agent-task forms
  workflows/              CI
scripts/
  made.mjs                CLI/orquestrador
  made-mcp.mjs            servidor MCP stdio
  invoke-windows-cli.ps1 wrapper seguro para CLIs .cmd no Windows
.mcp.json                 config MCP Claude Code
made.config.json          providers, modelos, routing e segurança
schemas/                  JSON schemas
```

## Concorrência e isolamento

O lock impede dois processos de executar o mesmo ID simultaneamente **no mesmo checkout**. **Não** deteta dois IDs diferentes que tentam editar os mesmos ficheiros. Ambas as IDEs só partilham a fila quando abrem exatamente o mesmo checkout. Git worktrees copiam `.agents/tasks/`, pelo que os estados e locks não são sincronizados entre worktrees. MADE v0.1 ainda não tem gestor de worktrees nem serviço central de locks.

Para trabalho paralelo com escritores, usa branches/worktrees separados com ownership de ficheiros e integração/revisão em série, mas mantém a checkout principal como coordenador e reconcilia manualmente o estado das tarefas. Não assumes que os locks são partilhados entre worktrees.

A fila é local a um checkout/filesystem. Não é uma fila distribuída para várias máquinas; para coordenação multi-host substitui-a por PostgreSQL/Redis ou um serviço dedicado com leases, heartbeats e fencing tokens.

## Segurança e limitações

- Não são usados flags para contornar permissões dos providers.
- Os hooks são guardrails, não uma sandbox nem uma fronteira de segurança completa.
- O exit code 0 apenas indica que o CLI terminou; não prova que o código está correto.
- A revisão é um passo separado. Trabalho crítico continua a precisar de atenção humana.
- As issue forms criam GitHub Issues, mas ainda não existe sincronização automática GitHub ↔ MADE.
- O Advisor pode sugerir subtarefas, mas o fan-out automático de tarefas dependentes ainda não está implementado.
- A fila atual não fornece locking por ficheiro para tarefas diferentes.

## Comandos úteis

```bash
npm run made -- doctor
npm run made -- models antigravity
npm run made -- models claude
npm run made -- task list
npm run made -- task unlock MADE-... --force
```

Usa `task unlock` apenas depois de confirmares que o processo anterior terminou mesmo.

## Testes

```bash
npm test
npm run doctor
```

Os testes cobrem a triagem por tiers, regras de risco crítico, dry-run, prevenção de regressão de estado e MCP local. A execução real de modelos exige os respetivos CLIs e autenticação no teu computador.

## Licença

MIT. Ver `LICENSE`.
