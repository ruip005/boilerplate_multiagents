# Operations runbook

## Routine task lifecycle

1. Create a task through `made task create` or review an issue and create the corresponding task.
2. Inspect it using `made task show <ID>`.
3. Route it using `made route <ID>`.
4. Preview the provider command using `made run <ID> --dry-run`.
5. Execute with `made run <ID>`.
6. Inspect attempt artifacts under `.agents/tasks/artifacts/<ID>/`.
7. Run independent review with `made review <ID>`.
8. If changes are required, inspect the review artifact, then run `made task reopen <ID> --note "Address review findings"`. This moves the task from `review` (or `failed`) to `ready` while preserving attempts and artifacts. Do not edit status files manually or while a lock is held.

## Reopening work after review

```bash
npm run made -- task reopen MADE-<id> --note "Address reviewer findings"
npm run made -- route MADE-<id>
npm run made -- run MADE-<id>
```

Only tasks in `review` or `failed` can be reopened. The task is moved to `ready`; earlier attempts and artifacts remain available for comparison.

## Recovering a lock

If a process crashes, inspect `.agents/tasks/locks/<ID>.lock/owner.json`, check the PID and host, and confirm the provider process is no longer active. Only then run:

```bash
npm run made -- task unlock <ID> --force
```

Do not remove locks based only on age. The configured lease is metadata for future heartbeat/lease support; v0.1 does not automatically expire a lock.

## Provider diagnostics

```bash
agy --version
agy models
claude --version
claude --help
npm run doctor
```

Provider CLIs must be authenticated interactively before headless invocations. `doctor` does not test model entitlements or subscription credit availability.

## Task artifact hygiene

Task artifacts may contain code excerpts, test output, and model responses. Review them before committing or sharing. Do not store `.env` contents, private keys, live credentials, or personal data in task descriptions or provider logs.

## MCP server

The same queue can be operated from Antigravity and Claude Code using the project MCP configs (`.agents/mcp_config.json` and `.mcp.json`). Approve the project server in each IDE, then use its `made_task_*` tools. In Antigravity CLI use `/mcp`; in Claude Code inspect the server with `claude mcp list` or `/mcp`. `made_task_run` launches a headless provider CLI and may edit files; `made_task_route` only previews the route. Keep the two IDEs on the same local checkout. Separate Git worktrees contain separate task queues and locks in v0.1.
