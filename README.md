# MADE — Multi-Agent Development Engine

> A local-first starter kit for coordinating Antigravity, Claude Code, and future coding agents through one shared task queue, configurable model routing, escalation, skills, hooks, and GitHub workflows.

**Status:** starter boilerplate / v0.1.0. The queue, deterministic routing, Advisor pass, CLI adapters, MCP bridge, lock handling, hooks, and GitHub templates are implemented. The provider CLIs and account access must be installed and authenticated on the machine that runs MADE.

## What you get

- **External orchestrator:** `made` CLI owns task IDs, status transitions, model selection, locks, run history, artifacts, and review handoff.
- **Shared task queue:** `.agents/tasks/` is the canonical queue used by both tools.
- **Model router:** Hydrogen → Neon → Carbon based on complexity/risk heuristics, with explicit model overrides.
- **Escalation:** an agent can emit `MADE_STATUS: ESCALATE`; non-zero CLI exits and a missing `MADE_STATUS: COMPLETE` marker can also trigger a higher tier, within a configured limit.
- **Two provider adapters:** Antigravity CLI (`agy`) and Claude Code CLI (`claude`).
- **Role-based agents:** Advisor, Researcher, Architect, Implementer, Tester, Reviewer.
- **Skills:** matching task-planning, code-review, security-review, testing, and GitHub issue authoring skills mirrored for each tool.
- **Hooks:** safety gate and audit logging for Antigravity and Claude Code.
- **GitHub assets:** issue forms, PR template, CI workflow, contributing and security policies.
- **No runtime npm dependencies:** Node's built-in APIs are used by the orchestrator and test suite.

## Architecture

```text
                  Human / GitHub Issue
                           |
                           v
                  MADE Task Inbox
                  .agents/tasks/inbox
                           |
                           v
                 External MADE Router
               risk + complexity + policy
                           |
              +------------+------------+
              |                         |
              v                         v
       Antigravity CLI             Claude Code CLI
       agy -p --model              claude -p --model
              |                         |
       Hydrogen / Neon / Carbon   Haiku / Sonnet / Opus
              |                         |
              +------------+------------+
                           |
                           v
                   Shared Task Record
                           |
                           v
              Independent Reviewer Agent
                           |
             +-------------+-------------+
             |                           |
             v                           v
          Completed                    Review
```

### Separation of responsibilities

- **Advisor:** classifies a task, identifies risk, suggests decomposition, and recommends a tier. The agent definition is `.agents/agents/made-advisor.md` (and can be invoked as a Claude/Antigravity subagent). The external router remains the deterministic dispatch authority.
- **Router:** applies configured keywords, priority, thresholds, and model catalog to select the initial tier.
- **Orchestrator:** claims the task with an atomic lock, launches the configured CLI, records attempts/artifacts, escalates, and moves the task to review.
- **Reviewer:** independently inspects implementation and evidence. Approval is separate from the implementer's completion marker.

## Requirements

- Node.js **20.11+**.
- Git repository recommended.
- Antigravity CLI (`agy`) and/or Claude Code CLI (`claude`) installed and authenticated.
- The CLIs must be available on `PATH`, or their command can be changed in `made.config.json`.

## Quick start

### 1. Install / open the workspace

```bash
git clone <your-repository-url>
cd made-multi-agent-engine
npm install
```

There are no runtime dependencies; `npm install` is optional but initializes the normal npm workspace experience.

### 2. Authenticate the provider CLIs

Authenticate each CLI interactively before using it headlessly. Check the current installed commands:

```bash
agy --version
agy models
claude --version
claude --help
```

The default Antigravity catalog uses the configured Gemini 4 Hydrogen, Neon, and Carbon model slugs. The optional LLM Advisor uses the separately configured Neon model (`gemini-4-neon-high`) and the `made-advisor` subagent; it does not depend on Antigravity’s special planner/executor Orchestrator alias. Model availability can depend on the installed CLI, account, and rollout; update `made.config.json` if `agy models` shows different identifiers.

### 3. Check the setup

```bash
npm run doctor
npm test
```

`doctor` verifies whether the provider commands can be launched and creates queue directories. It does **not** verify authentication, subscription limits, or model entitlements.

### 4. Create and route a task

```bash
npm run made -- task create "Implement a health endpoint" \
  --description "Add GET /health with status and uptime, following existing API conventions. Add focused tests." \
  --priority medium

npm run made -- task list
npm run made -- advise MADE-<id>
npm run made -- route MADE-<id> --advisor
```

The create command prints the real generated ID. Copy that ID into the route/run commands. `advise` invokes a dedicated read-only Advisor model, asks for a strict JSON recommendation and saves it in the task record/artifacts. `route --advisor` does the same before displaying the final route.

### 5. Preview, then execute

```bash
npm run made -- run MADE-<id> --dry-run
npm run made -- run MADE-<id> --advisor
```

The dry run prints the selected provider/model and exact argument structure without launching an agent (even when `--advisor` is present). The real run launches the configured CLI in the repository root. Add `--advisor` to run a separate LLM triage pass first; this consumes an additional model call. Without it, routing uses the deterministic heuristic and any fresh saved Advisor recommendation. On a successful agent process, the task moves to `review`, not directly to `completed`.

### 6. Run independent review

```bash
npm run made -- review MADE-<id>
```

By default, the reviewer is routed to the *other* provider from the default execution provider. This encourages independent cross-provider review. You can override it:

```bash
npm run made -- review MADE-<id> --provider antigravity
```

A reviewer must end with `MADE_REVIEW: APPROVED` for MADE to move the task to `completed`. Otherwise it stays in review with the findings artifact. To return a task from `review` or `failed` to `ready`, use `npm run made -- task reopen MADE-<id> --note "Address reviewer findings"` (history and previous artifacts are preserved).

## Routing policy

Default routing thresholds are in `made.config.json`:

| Score | Initial tier | Typical task |
|---:|---|---|
| 0–29 | Hydrogen | Small fixes, explanation, docs, bounded single-file work |
| 30–59 | Neon | Normal feature work, APIs, integrations, tests, multi-file changes |
| 60–100 | Carbon | Cross-system changes, difficult debugging, architecture, complex refactors |
| Critical keyword / critical priority | Carbon | Auth, authorization, RLS, tenancy, cryptography, payments, secrets, data integrity, production changes |

This first version uses **deterministic heuristics**, not an LLM's self-reported confidence. It is intentionally transparent and editable. The Advisor agent provides a richer analysis/decomposition when invoked in the IDE. For an automated, machine-readable recommendation from the separate Advisor model, use `made advise <ID>` or add `--advisor` to `route` / `run`. That LLM pass is optional and costs an additional model call. Do not treat either heuristic score or LLM recommendation as a formal risk assessment.

### Provider mapping

| Tier | Antigravity default | Claude Code default |
|---|---|---|
| Hydrogen | `gemini-4-hydrogen-medium` | `haiku` |
| Neon | `gemini-4-neon-high` | `sonnet` |
| Carbon | `gemini-4-carbon-high` | `opus` |
| Architect | Carbon High | Opus |

Change these aliases in `made.config.json`. Names like `hydrogen`, `neon`, and `carbon` are MADE tiers; they are not hard-coded assumptions in the router.

## Queue lifecycle

```text
inbox -> in-progress -> review -> completed
                     \-> failed
```

The normal execution path moves tasks from `inbox` (or `ready`) to `in-progress`, then to `review`; an approved independent review moves them to `completed`. Failed runs move to `failed`. `ready` is also the destination for explicitly reopened tasks. `claimed` is reserved for a future dispatch workflow. Only one lock can be acquired for a task at a time.

Useful commands:

```bash
npm run made -- task list
npm run made -- task show MADE-<id>
npm run made -- task complete MADE-<id> --note "Human verified acceptance criteria"
npm run made -- task fail MADE-<id> --note "Blocked by missing dependency"
npm run made -- task reopen MADE-<id> --note "Changes required by reviewer"
npm run made -- task unlock MADE-<id> --force
```

**Unlock warning:** use `--force` only after verifying the previous agent process has stopped. A lock is intentionally not auto-deleted based only on age because the process may still be working.

## Working with both tools

### Antigravity

Open this repository as the Antigravity workspace. The project-level customization files are:

- `.agents/AGENTS.md` — shared project rules.
- `.agents/agents/*.md` — custom subagents.
- `.agents/skills/*/SKILL.md` — skills.
- `.agents/hooks.json` — lifecycle hooks.

In Antigravity CLI, run `/hooks` to inspect loaded hooks and `agy agents` to check discovered agents. The standalone CLI adapter used by MADE is `agy -p ... --model ... --output-format json`.

### Claude Code

Open the same repository with Claude Code. The project-level customization files are:

- `CLAUDE.md` and `AGENTS.md` — shared entry instructions.
- `.claude/agents/*.md` — Claude subagents.
- `.claude/skills/*/SKILL.md` — skill copies.
- `.claude/settings.json` — hooks.

Use `/agents` inside Claude Code to inspect available custom subagents.

### MCP — task intake from both IDEs

MADE includes a small local stdio MCP server so either IDE can create, inspect, route and run work in the same queue. Both integrations invoke the same `scripts/made-mcp.mjs` server and the same `scripts/made.mjs` CLI; there is no second database or separate task list.

- Antigravity workspace config: `.agents/mcp_config.json`. Open the workspace and inspect/enable the `made` server in Antigravity’s MCP controls.
- Claude Code project config: `.mcp.json`. Open the repository, review the project MCP server approval prompt, and approve `made` for this workspace.
- Available tools: `made_task_create`, `made_task_list`, `made_task_show`, `made_task_advise`, `made_task_route`, `made_task_run`, `made_task_review`, `made_task_reopen`.

Example flow from either IDE: create task → inspect/route → run only when implementation is requested → independently review. `made_task_route` does not execute code. `made_task_run` can modify the working tree and consume model usage; use `dryRun: true` to preview. `made_task_advise` is a separate model call. The MCP server has a 30-minute default child-process ceiling (`MADE_MCP_MAX_RUNTIME_MS` can override it); Antigravity’s server timeout is configured in `.agents/mcp_config.json`; Claude Code’s per-server timeout is in `.mcp.json`.

The task-intake skill teaches agents when to use the queue and includes a recursion guard: a headless provider that receives an existing MADE task ID must execute that assigned phase rather than creating/running a duplicate task.

MCP transport is local stdio. This does not make the filesystem queue distributed; both IDEs must work on the same local checkout/filesystem. The MCP server exposes only the MADE task operations above and does not provide arbitrary shell execution.

### Shared skills

The skills are duplicated in `.agents/skills/` and `.claude/skills/` because the tools discover customizations from different project paths. Keep the two copies synchronized when editing a skill. The shared policy and task contracts remain in `.agents/AGENTS.md`.

## Parallel work and isolation

The queue lock prevents two processes from executing the **same task ID in the same checkout**. It does not detect overlapping file ownership across different task IDs. Both IDEs share the same queue only when they open the same local checkout. Git worktrees copy `.agents/tasks/`; their queue state and locks are not shared automatically. MADE v0.1 has no worktree manager or central locking service. Before attempting parallel writers:

1. Split work into tasks with clearly disjoint file ownership.
2. Prefer separate Git branches/worktrees for each writer.
3. Keep integration and review serial.
4. Do not run two agents against the same working tree if both may edit overlapping files.
5. When using separate worktrees manually, keep the primary checkout as the authoritative coordinator and reconcile task state deliberately; do not assume locks synchronize between worktrees.

This starter kit currently coordinates local CLIs in one local checkout. A Git repository alone is not a distributed lock service. For multi-machine or remote-agent coordination, replace the local filesystem queue with PostgreSQL/Redis or a dedicated queue API before relying on it across hosts.

## Safety model

- No provider permission bypass is added to the generated CLI commands.
- The hooks block selected destructive shell patterns and writes to secret-like paths. They are guardrails, not a complete sandbox or security boundary.
- Antigravity headless runs follow configured tool permissions; tools requiring unavailable approval may be soft-denied. Configure narrowly scoped permissions in Antigravity settings, not broad skip-permission flags.
- Claude reviewer subagent is restricted to read-only tools in its agent frontmatter.
- A process exit code of zero means the CLI completed a turn, not that the feature is correct. Every implementation goes to review.
- Critical-risk work is flagged for review even if the agent emits `MADE_STATUS: COMPLETE`.

## Configuration

Edit `made.config.json` to adjust:

- `routing.defaultProvider`
- `routing.thresholds`
- critical/high/medium keyword lists
- `routing.maxEscalations`
- `routing.escalateOnNonZeroExit` and `routing.escalateOnIncompleteResponse`
- provider commands, model identifiers, effort and timeouts
- safety and queue paths

The model catalog is deliberately explicit. If a model slug stops working, `agy` should fail rather than silently selecting a different model. Refresh the catalog using `agy models`.

## Repository map

```text
.agents/
  AGENTS.md              shared contract
  agents/                Antigravity specialist subagents
  skills/                Antigravity skill packages
  hooks.json             Antigravity lifecycle hooks
  mcp_config.json        Antigravity MCP server configuration
  hooks/                 hook handlers
  tasks/                 shared task queue and artifacts
  shared/                architecture decisions and project context
.claude/
  agents/                Claude Code subagents
  skills/                Claude Code skill packages
  settings.json          Claude Code hooks
.mcp.json                  Claude Code project MCP configuration
scripts/made-mcp.mjs       shared stdio MCP server
scripts/invoke-windows-cli.ps1 Windows-safe .cmd CLI launcher
.github/
  ISSUE_TEMPLATE/        bug, feature and agent-task forms
  workflows/             CI
scripts/made.mjs         external orchestrator CLI
made.config.json         provider, model, routing and safety configuration
schemas/                 JSON schema for configuration
.made/logs/              local audit/event logs
```

## Roadmap ideas

- Automatic fan-out of Advisor-proposed subtasks into dependency-aware child tasks.
- Git worktree manager for task-scoped write isolation and controlled merge.
- PostgreSQL/Redis queue for multi-host coordination.
- Web dashboard / task board and provider usage telemetry.
- GitHub Issues ↔ MADE task synchronization and optional webhook intake.
- Structured evaluation of model output, acceptance criteria, and escalation triggers.

## License

MIT. See `LICENSE`.
#   b o i l e r p l a t e _ m u l t i a g e n t s  
 