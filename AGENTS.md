# Agent Entry Point

Read `.agents/AGENTS.md` for the shared multi-agent contract. The task queue and authoritative status live in `.agents/tasks/`; use the MADE CLI rather than moving task files manually.

Use the project `made` MCP server (configured in `.agents/mcp_config.json` and `.mcp.json`) for task intake when available. Read `.agents/skills/task-intake/SKILL.md`; never recursively create or execute a task that already has an assigned MADE TASK ID.
