# Claude Code Instructions

Read `AGENTS.md` and `.agents/AGENTS.md` before working. Follow the shared MADE queue contract. Use `.claude/agents/` for Claude-specific isolated agents and `.claude/skills/` for Claude skill discovery; the canonical skill content is mirrored from `.agents/skills/`.

Do not start a task that is already locked by another process. Do not mark work complete without tests and evidence. Reviewer subagents must remain read-only. Never bypass permission prompts or access secrets.


For new repository implementation/debugging work, use the `task-intake` skill and the project `made` MCP tools when available. Create one shared task, route it, and invoke `made_task_run` only when execution is requested. When a headless prompt already contains a MADE TASK ID, do not create or launch another task.
