#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const mode = process.argv[2] || 'audit';
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
let input = {};
try { input = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { input = {}; }

const dangerous = [
  /\brm\s+-rf\s+\/(?:\s|$)/i,
  /\bgit\s+push\s+.*--force(?:-with-lease)?/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bdrop\s+(?:database|schema)\b/i,
  /\bterraform\s+destroy\b/i,
  /\bRemove-Item\b.*-Recurse.*-Force/i,
  /\bdel\s+\/s\s+\/q\b/i,
  /\bformat\s+[a-z]:/i
];
function isProtected(value) {
  const normalized = String(value || '').replaceAll('\\', '/');
  const basename = normalized.split('/').at(-1) || '';
  if (basename === '.env.example') return false;
  return basename === '.env' || /^\.env\.(?!example$)/i.test(basename) || /(^|\/)(secrets|certs)(\/|$)/i.test(normalized) || /\.(pem|key)$/i.test(basename);
}
function emit(value) { process.stdout.write(`${JSON.stringify(value)}\n`); }

const event = input.hookEventName || mode;
if (mode === 'session-start' || event === 'SessionStart') {
  emit({ injectSteps: [{ systemMessage: { systemMessage: 'MADE workspace active. Read .agents/AGENTS.md. Coordinate through .agents/tasks/. Never bypass permissions, edit secrets, or mark tasks complete without evidence.' } }] });
} else if (mode === 'pre-tool' || event === 'PreToolUse') {
  const tool = input.toolCall?.name || '';
  const args = input.toolCall?.args || {};
  const command = args.CommandLine || args.command || args.commandLine || args.command_line || '';
  const target = args.Path || args.path || args.filePath || args.file_path || '';
  const reason = tool === 'run_command' && dangerous.some((pattern) => pattern.test(command))
    ? 'MADE safety gate: potentially destructive shell command blocked. Ask a human and use an explicit, reviewed procedure.'
    : ['write_file', 'edit_file'].includes(tool) && isProtected(target)
      ? 'MADE safety gate: writing secret/credential material is blocked. Use an approved secret-management workflow.'
      : null;
  if (reason) emit({ decision: 'deny', reason });
  else emit({ decision: 'allow' });
} else {
  const cwd = input.cwd || process.cwd();
  const logPath = path.join(cwd, '.made', 'logs', 'hooks.jsonl');
  try {
    await fs.mkdir(path.dirname(logPath), { recursive: true });
    await fs.appendFile(logPath, `${JSON.stringify({ at: new Date().toISOString(), source: 'antigravity', event: input.hookEventName || mode, tool: input.toolCall?.name || input.toolName || null, conversationId: input.conversationId || null })}\n`);
  } catch { /* hooks must not break the agent when audit storage is unavailable */ }
  emit({});
}
