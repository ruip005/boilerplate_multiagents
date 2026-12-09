# Architecture

## Design goals

1. Keep task orchestration independent from any one model vendor or IDE.
2. Use native CLI entry points rather than undocumented UI automation.
3. Share task state between Antigravity and Claude Code in one repository checkout.
4. Separate planning, execution, testing, and independent review.
5. Make routing and escalation inspectable and configurable.
6. Fail closed for missing models or unavailable provider commands; do not silently downgrade.

## Components

### Task store

A task is a JSON record placed in exactly one status directory under `.agents/tasks/`. The record includes a stable ID, description, priority, provider/model overrides, attempts, timestamps, artifacts, and optional dependency metadata.

### Lock manager

`made run` and `made review` use atomic directory creation under `.agents/tasks/locks/<ID>.lock`. Directory creation is the claim primitive. The lock owner file records PID, hostname, timestamp and lease metadata. A stale lock is not removed automatically because checking elapsed time cannot prove the process is dead.

### Router

The router computes a transparent score using configured keywords, description length, and priority. Critical words force Carbon. The mapping from logical tier to provider-specific model ID lives in `made.config.json`.

### MCP bridge

`scripts/made-mcp.mjs` exposes a bounded set of task tools over local stdio for Antigravity and Claude Code. The server delegates to the existing MADE CLI via `spawn()` with an argument array and `shell: false`, so there is one state machine and one set of validation rules. It does not expose a generic command-execution tool.

### Provider adapters

- Antigravity: `agy -p <prompt> --model <slug> --output-format json [--effort ...]`
- Claude Code: `claude -p <prompt> --model <alias> --output-format json`

Commands use `spawn()` with an argument array and `shell: false`. On Windows, npm `.cmd` shims are invoked via `scripts/invoke-windows-cli.ps1` using a base64 JSON payload, avoiding shell interpolation of the task prompt.

### Escalation

Escalation occurs when:

- the agent explicitly returns `MADE_STATUS: ESCALATE`, or
- the provider process fails / times out and `escalateOnNonZeroExit` is enabled.

Escalation walks Hydrogen → Neon → Carbon. It is bounded by `maxEscalations`. A missing executable is treated as an environment/configuration problem, not model weakness; the run fails rather than burning attempts on larger tiers.

### Review

Successful execution moves the task to review. A separate reviewer process checks the work and emits `MADE_REVIEW: APPROVED` or `MADE_REVIEW: CHANGES_REQUIRED`. Only the explicit approval marker moves it to completed. Critical tasks remain flagged for human attention.

## Concurrency boundaries

The current queue is local filesystem state. The MCP server is a local stdio entry point, not a remote queue service. Atomic directory locks coordinate processes sharing the same local filesystem. This does not provide reliable distributed coordination over arbitrary network shares or Git remotes. Different task IDs may still edit the same files; use separate worktrees and disjoint ownership for parallel writers. However, each worktree contains its own copy of `.agents/tasks/`, so v0.1 does not share queue state/locks across worktrees. Keep the primary checkout as coordinator and reconcile worktree tasks manually.

## Future state store

A remote queue backend should provide compare-and-swap status transitions, expiring leases with heartbeats, fencing tokens, owner identity, idempotency keys, and an append-only event log. Do not replace these with Git commits as a coordination primitive.
