# GitHub workflow

The repository includes issue forms for:

- bug reports with reproduction and observed/expected behavior;
- feature requests with outcome and acceptance criteria;
- agent tasks with priority, risk, dependencies and verification expectations.

The pull-request template asks for task linkage, tests, risk/rollout details, and agent provenance. CI runs the Node built-in test suite and syntax checks on Node 20 and 22.

The issue forms create GitHub issues only. Automatic synchronization from GitHub Issues into `.agents/tasks/` is intentionally not included in v0.1. It is a future integration and should use a GitHub App or fine-grained token with minimum permissions.


## From an issue to a MADE task

Use the `Agent task` issue form to capture goals, priority, risk, acceptance criteria and verification. A teammate or IDE agent can then create the corresponding shared task with `made_task_create` (MCP) or `made task create` (CLI). The issue form does not currently sync itself into the queue; record the GitHub issue URL in the task description until a GitHub App/webhook integration is added.
