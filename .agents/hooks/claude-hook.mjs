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
function block(reason) { process.stderr.write(`${reason}\n`); process.exit(2); }

if (mode === 'pre-tool' || input.hook_event_name === 'PreToolUse') {
  const tool = input.tool_name || '';
  const toolInput = input.tool_input || {};
  const command = toolInput.command || '';
  const target = toolInput.file_path || toolInput.path || toolInput.filePath || '';
  if (tool === 'Bash' && dangerous.some((pattern) => pattern.test(command))) {
    block('MADE safety gate: potentially destructive shell command blocked. Ask a human and use an explicit, reviewed procedure.');
  }
  if (['Write', 'Edit', 'MultiEdit'].includes(tool) && isProtected(target)) {
    block('MADE safety gate: writing secret/credential material is blocked. Use an approved secret-management workflow.');
  }
}

const cwd = process.cwd();
const logPath = path.join(cwd, '.made', 'logs', 'hooks.jsonl');
try {
  await fs.mkdir(path.dirname(logPath), { recursive: true });
  await fs.appendFile(logPath, `${JSON.stringify({ at: new Date().toISOString(), source: 'claude-code', event: input.hook_event_name || mode, tool: input.tool_name || null, sessionId: input.session_id || null })}\n`);
} catch { /* audit logging is best-effort */ }
process.stdout.write('{}\n');
