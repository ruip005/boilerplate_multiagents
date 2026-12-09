# Model routing policy

## Logical tiers

| Tier | Intent | Typical tasks |
|---|---|---|
| Hydrogen | Fast and economical | Read-only research, docs, small isolated fixes |
| Neon | Balanced | Normal implementation, tests, integrations |
| Carbon | Deep reasoning | Complex refactors, architecture, hard debugging, high-risk code |

The logical tier name does not imply a universal capability guarantee. It maps to a provider-specific model identifier in `made.config.json`.

## Deterministic scoring

The current implementation uses:

- base score: 12
- task description length: small bounded increment
- medium-complexity keyword matches: +7 each, capped
- high-complexity keyword matches: +10 each, capped
- high priority: +8
- critical priority: +18 and force Carbon
- critical keyword: force score to at least 82 and force Carbon

Thresholds are configurable. The scoring system is a triage heuristic, not a benchmark or formal risk score.

## Escalation contract

An agent must end a blocked/overloaded execution with:

```text
MADE_STATUS: ESCALATE
Reason: <one sentence>
```

A complete execution must end with:

```text
MADE_STATUS: COMPLETE
```

The orchestrator never treats an escalation marker as success. It advances one tier at a time while the configured budget allows. A zero exit code alone is not proof of correctness. A missing completion marker triggers escalation while a higher tier remains; once the escalation budget is exhausted, the task goes to review flagged for human attention.

## Override examples

```bash
# Force Claude Code and the Sonnet/Neon logical tier
npm run made -- route MADE-... --provider claude --model neon

# Force Antigravity Carbon for a one-off run
npm run made -- run MADE-... --provider antigravity --model carbon --dry-run
```

## Updating model IDs

Run `agy models` after Antigravity CLI updates and edit the exact IDs in `made.config.json`. The adapter pins the requested model. Unknown model IDs should fail loudly. Claude Code model aliases are also configurable and must be supported by the installed Claude Code version and account.
