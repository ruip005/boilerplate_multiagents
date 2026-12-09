#!/usr/bin/env node
/**
 * Minimal MCP stdio server for MADE. It deliberately delegates to the existing
 * CLI so the MCP interface and terminal interface share one implementation.
 * No runtime npm dependencies are required.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import readline from 'node:readline';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'scripts', 'made.mjs');
const PROTOCOL_VERSION = '2024-11-05';
const requestedRuntime = Number(process.env.MADE_MCP_MAX_RUNTIME_MS || 30 * 60 * 1000);
const MAX_RUNTIME_MS = Number.isFinite(requestedRuntime) && requestedRuntime >= 1000 ? requestedRuntime : 30 * 60 * 1000;

const string = (description) => ({ type: 'string', description });
const priority = { type: 'string', enum: ['low', 'medium', 'high', 'critical'] };
const provider = { type: 'string', enum: ['antigravity', 'claude'] };
const tier = { type: 'string', enum: ['hydrogen', 'neon', 'carbon'] };
const boolean = { type: 'boolean' };

const TOOLS = [
  {
    name: 'made_task_create',
    description: 'Create a task in the shared .agents/tasks/inbox queue. Use for repository work that should be tracked across Antigravity and Claude Code.',
    inputSchema: { type: 'object', properties: {
      title: string('Short, actionable task title.'),
      description: string('Scope, context, constraints and acceptance criteria.'),
      priority,
      provider: { ...provider, description: 'Optional preferred provider.' },
      parentId: string('Optional parent MADE task ID.')
    }, required: ['title'], additionalProperties: false }
  },
  {
    name: 'made_task_list',
    description: 'List tasks in the shared MADE queue. Optionally filter by status.',
    inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['inbox', 'ready', 'claimed', 'in-progress', 'review', 'completed', 'failed'] } }, additionalProperties: false }
  },
  {
    name: 'made_task_show',
    description: 'Read the full task record, including routing decisions, attempts and review metadata.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.') }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'made_task_advise',
    description: 'Ask the configured read-only LLM Advisor to assess complexity, risk, subtasks and required review. This consumes a model call.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.'), provider }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'made_task_route',
    description: 'Calculate and record the selected provider/model tier without executing the task. Use advisor=true for a fresh LLM triage pass.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.'), provider, model: tier, advisor: boolean }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'made_task_run',
    description: 'Execute a queued task through the external MADE router and selected headless provider CLI. This can edit repository files and consume model usage. Use only after task scope and acceptance criteria are clear.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.'), provider, model: tier, advisor: boolean, dryRun: boolean, maxEscalations: { type: 'integer', minimum: 0, maximum: 2 } }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'made_task_review',
    description: 'Run the independent read-only reviewer for a task already in review. Approval moves it to completed; otherwise it stays in review.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.'), provider, dryRun: boolean }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'made_task_reopen',
    description: 'Reopen a task from review or failed into ready after addressing or triaging the previous result.',
    inputSchema: { type: 'object', properties: { id: string('MADE task ID.'), note: string('Why the task is being reopened.') }, required: ['id'], additionalProperties: false }
  }
];

function assertObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Tool arguments must be a JSON object.');
}
function requiredString(args, key) {
  if (typeof args[key] !== 'string' || !args[key].trim()) throw new Error(`'${key}' must be a non-empty string.`);
  return args[key].trim();
}
function optionalEnum(args, key, values) {
  if (args[key] === undefined) return undefined;
  if (!values.includes(args[key])) throw new Error(`Invalid '${key}'. Allowed values: ${values.join(', ')}.`);
  return args[key];
}
function optionalBoolean(args, key) {
  if (args[key] === undefined) return false;
  if (typeof args[key] !== 'boolean') throw new Error(`'${key}' must be a boolean.`);
  return args[key];
}
function buildArgs(name, raw) {
  const args = raw ?? {};
  assertObject(args);
  const extra = Object.keys(args).filter((key) => !TOOLS.find((tool) => tool.name === name).inputSchema.properties[key]);
  if (extra.length) throw new Error(`Unexpected argument(s): ${extra.join(', ')}`);
  const cli = [];
  if (name === 'made_task_create') {
    cli.push('task', 'create', requiredString(args, 'title'));
    if (args.description !== undefined) {
      if (typeof args.description !== 'string') throw new Error("'description' must be a string.");
      cli.push('--description', args.description);
    }
    const p = optionalEnum(args, 'priority', ['low', 'medium', 'high', 'critical']);
    const prov = optionalEnum(args, 'provider', ['antigravity', 'claude']);
    if (p) cli.push('--priority', p);
    if (prov) cli.push('--provider', prov);
    if (args.parentId !== undefined) cli.push('--parent-id', requiredString(args, 'parentId'));
  } else if (name === 'made_task_list') {
    cli.push('task', 'list');
    const status = optionalEnum(args, 'status', ['inbox', 'ready', 'claimed', 'in-progress', 'review', 'completed', 'failed']);
    if (status) cli.push('--status', status);
  } else if (name === 'made_task_show' || name === 'made_task_advise') {
    const id = requiredString(args, 'id');
    if (name === 'made_task_show') cli.push('task', 'show', id);
    else {
      cli.push('advise', id);
      const p = optionalEnum(args, 'provider', ['antigravity', 'claude']);
      if (p) cli.push('--provider', p);
    }
  } else if (name === 'made_task_route' || name === 'made_task_run') {
    const id = requiredString(args, 'id');
    cli.push(name === 'made_task_route' ? 'route' : 'run', id);
    const p = optionalEnum(args, 'provider', ['antigravity', 'claude']);
    const model = optionalEnum(args, 'model', ['hydrogen', 'neon', 'carbon']);
    if (p) cli.push('--provider', p);
    if (model) cli.push('--model', model);
    if (optionalBoolean(args, 'advisor')) cli.push('--advisor');
    if (name === 'made_task_run') {
      if (optionalBoolean(args, 'dryRun')) cli.push('--dry-run');
      if (args.maxEscalations !== undefined) {
        if (!Number.isInteger(args.maxEscalations) || args.maxEscalations < 0 || args.maxEscalations > 2) throw new Error("'maxEscalations' must be an integer from 0 to 2.");
        cli.push('--max-escalations', String(args.maxEscalations));
      }
    }
  } else if (name === 'made_task_review') {
    cli.push('review', requiredString(args, 'id'));
    const p = optionalEnum(args, 'provider', ['antigravity', 'claude']);
    if (p) cli.push('--provider', p);
    if (optionalBoolean(args, 'dryRun')) cli.push('--dry-run');
  } else if (name === 'made_task_reopen') {
    cli.push('task', 'reopen', requiredString(args, 'id'));
    if (args.note !== undefined) {
      if (typeof args.note !== 'string') throw new Error("'note' must be a string.");
      cli.push('--note', args.note);
    }
  } else {
    throw new Error(`Unknown MADE tool '${name}'.`);
  }
  return cli;
}

function runCli(args) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;
    const child = spawn(process.execPath, [CLI, ...args], { cwd: ROOT, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...result, stdout, stderr, timedOut });
    };
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => finish({ code: 1, error: error.message }));
    child.on('close', (code, signal) => finish({ code: code ?? 1, signal }));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => { if (!settled) child.kill('SIGKILL'); }, 5000).unref();
    }, MAX_RUNTIME_MS);
    timer.unref?.();
  });
}

async function callTool(name, args) {
  const cliArgs = buildArgs(name, args);
  const result = await runCli(cliArgs);
  const detail = [
    `Exit code: ${result.code}${result.timedOut ? ' (MCP timeout)' : ''}`,
    result.stdout ? `STDOUT:\n${result.stdout.trimEnd()}` : '',
    result.stderr ? `STDERR:\n${result.stderr.trimEnd()}` : '',
    result.error ? `ERROR: ${result.error}` : ''
  ].filter(Boolean).join('\n\n');
  return { content: [{ type: 'text', text: detail || 'MADE command completed with no output.' }], isError: result.code !== 0 || Boolean(result.error) || result.timedOut };
}

function respond(id, result) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`);
}
function respondError(id, code, message, data) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } })}\n`);
}

async function handle(message) {
  if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    if (message?.id !== undefined) respondError(message.id, -32600, 'Invalid JSON-RPC request.');
    return;
  }
  const id = message.id;
  const hasId = id !== undefined && id !== null;
  try {
    if (message.method === 'initialize') {
      const requested = message.params?.protocolVersion;
      respond(id, {
        protocolVersion: typeof requested === 'string' ? requested : PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'made-multi-agent-engine', version: '0.1.0' },
        instructions: 'MADE is the shared task queue and external model router for this workspace. Use made_task_create for trackable repository work, then made_task_route or made_task_run. Do not start a second implementation run for a task already being executed by MADE.'
      });
      return;
    }
    if (message.method === 'notifications/initialized' || message.method === 'notifications/cancelled') return;
    if (message.method === 'ping') { if (hasId) respond(id, {}); return; }
    if (message.method === 'tools/list') { respond(id, { tools: TOOLS }); return; }
    if (message.method === 'tools/call') {
      const name = message.params?.name;
      if (!TOOLS.some((tool) => tool.name === name)) { respondError(id, -32602, `Unknown tool '${name}'.`); return; }
      const result = await callTool(name, message.params?.arguments ?? {});
      respond(id, result);
      return;
    }
    if (hasId) respondError(id, -32601, `Method not found: ${message.method}`);
  } catch (error) {
    if (hasId) respondError(id, -32602, error.message);
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let message;
  try { message = JSON.parse(line); }
  catch { process.stderr.write('[MADE MCP] Ignoring malformed JSON-RPC line.\n'); return; }
  void handle(message).catch((error) => process.stderr.write(`[MADE MCP] ${error.message}\n`));
});
