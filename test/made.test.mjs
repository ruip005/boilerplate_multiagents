import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'scripts', 'made.mjs');
const created = [];
function run(args) {
  const result = spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}
function extractId(text) {
  const match = text.match(/Created (MADE-[A-Z0-9-]+) in/);
  assert.ok(match, `Task ID not found in output: ${text}`);
  created.push(match[1]);
  return match[1];
}
async function cleanup() {
  for (const id of created) {
    for (const status of ['inbox', 'ready', 'claimed', 'in-progress', 'review', 'completed', 'failed']) {
      await fs.rm(path.join(ROOT, '.agents', 'tasks', status, `${id}.json`), { force: true });
    }
    await fs.rm(path.join(ROOT, '.agents', 'tasks', 'locks', `${id}.lock`), { recursive: true, force: true });
    await fs.rm(path.join(ROOT, '.agents', 'tasks', 'artifacts', id), { recursive: true, force: true });
  }
}

test('routes a small documentation change to Hydrogen', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Fix a README typo', '--description', 'Correct one typo in the project documentation.', '--priority', 'low']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id]);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Suggested tier: HYDROGEN/);
  assert.match(routed.stdout, /Selected: antigravity \/ HYDROGEN \/ gemini-4-hydrogen-medium/);
});

test('routes a normal feature request to Neon', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Implement API endpoint with integration tests', '--description', 'Implement a REST API endpoint, validation and integration tests.', '--priority', 'medium']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id]);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Suggested tier: NEON/);
  assert.match(routed.stdout, /Selected: antigravity \/ NEON \/ gemini-4-neon-high/);
});

test('forces high-risk tenant isolation and RLS work to Carbon', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Design multi-tenant authentication and PostgreSQL RLS', '--description', 'Review tenant isolation, row level security, authorization and data integrity.', '--priority', 'critical']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id]);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Suggested tier: CARBON/);
  assert.match(routed.stdout, /Selected: antigravity \/ CARBON \/ gemini-4-carbon-high/);
  assert.match(routed.stdout, /Risk: CRITICAL/);
});

test('dry-run does not invoke provider CLI', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Update docs', '--description', 'Small documentation change', '--priority', 'low']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const dryRun = run(['run', id, '--dry-run']);
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /Dry run only/);
});


test('critical-risk work cannot be downgraded by an explicit Hydrogen override', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Review authentication and row level security', '--description', 'Validate authorization and tenant isolation.', '--priority', 'high']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id, '--model', 'hydrogen']);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Risk: CRITICAL/);
  assert.match(routed.stdout, /Selected: antigravity \/ CARBON \/ gemini-4-carbon-high/);
});

test('running a task in completed status does not mutate it to failed', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'A completed demo task', '--description', 'Small documentation task.', '--priority', 'low']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const completed = run(['task', 'complete', id, '--note', 'Marked complete by test fixture']);
  assert.equal(completed.status, 0, completed.stderr);
  const attempted = run(['run', id]);
  assert.equal(attempted.status, 1);
  assert.match(attempted.stderr, /Cannot run task from status 'completed'/);
  const shown = run(['task', 'show', id]);
  assert.equal(shown.status, 0, shown.stderr);
  assert.match(shown.stdout, /"status": "completed"/);
});

test('routes a normal task to Claude Sonnet when the Claude provider is selected', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Implement a small API integration', '--description', 'Implement an API endpoint and tests.', '--priority', 'medium']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id, '--provider', 'claude']);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Selected: claude \/ NEON \/ sonnet/);
});

test('MCP stdio server advertises tools and creates a shared task', async (t) => {
  t.after(cleanup);
  const server = path.join(ROOT, 'scripts', 'made-mcp.mjs');
  const input = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'made-test', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'made_task_create', arguments: { title: 'MCP integration test task', description: 'Created from the MADE MCP contract.', priority: 'low' } } }
  ].map((item) => JSON.stringify(item)).join('\n') + '\n';
  const result = spawnSync(process.execPath, [server], { cwd: ROOT, input, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const messages = result.stdout.trim().split(/\r?\n/).map((line) => JSON.parse(line));
  const initialized = messages.find((message) => message.id === 1);
  assert.equal(initialized.result.serverInfo.name, 'made-multi-agent-engine');
  const listed = messages.find((message) => message.id === 2);
  assert.ok(listed.result.tools.some((tool) => tool.name === 'made_task_run'));
  const createdMessage = messages.find((message) => message.id === 3);
  assert.equal(createdMessage.result.isError, false);
  const output = createdMessage.result.content[0].text;
  const id = extractId(output);
  assert.match(output, /Created MADE-/);
});

test('reopens a failed task into ready without losing task history fields', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Reopen a failed task', '--description', 'A task that needs another implementation pass.', '--priority', 'medium']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const failed = run(['task', 'fail', id, '--note', 'Fixture failure']);
  assert.equal(failed.status, 0, failed.stderr);
  const reopened = run(['task', 'reopen', id, '--note', 'Retry after fixing the dependency']);
  assert.equal(reopened.status, 0, reopened.stderr);
  const shown = run(['task', 'show', id]);
  assert.equal(shown.status, 0, shown.stderr);
  const task = JSON.parse(shown.stdout);
  assert.equal(task.status, 'ready');
  assert.equal(task.reopenNote, 'Retry after fixing the dependency');
  assert.equal(task.note, 'Fixture failure');
});

test('Claude Code pre-tool hook blocks destructive shell commands', () => {
  const hook = path.join(ROOT, '.agents', 'hooks', 'claude-hook.mjs');
  const result = spawnSync(process.execPath, [hook, 'pre-tool'], {
    cwd: ROOT,
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'rm -rf /' } }),
    encoding: 'utf8'
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /MADE safety gate/);
});

test('Antigravity pre-tool hook denies writes to credential paths', () => {
  const hook = path.join(ROOT, '.agents', 'hooks', 'antigravity-hook.mjs');
  const result = spawnSync(process.execPath, [hook, 'pre-tool'], {
    cwd: ROOT,
    input: JSON.stringify({ hookEventName: 'PreToolUse', toolCall: { name: 'write_file', args: { Path: 'secrets/production.pem' } } }),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  const response = JSON.parse(result.stdout.trim());
  assert.equal(response.decision, 'deny');
  assert.match(response.reason, /secret\/credential material/);
});

test('critical priority forces Carbon even without a critical keyword', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Prepare ordinary documentation summary', '--description', 'Summarize an internal design note.', '--priority', 'critical']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const routed = run(['route', id, '--model', 'hydrogen']);
  assert.equal(routed.status, 0, routed.stderr);
  assert.match(routed.stdout, /Risk: CRITICAL/);
  assert.match(routed.stdout, /Selected: antigravity \/ CARBON \/ gemini-4-carbon-high/);
});

test('independent reviewer defaults to the provider opposite the task executor', async (t) => {
  t.after(cleanup);
  const createdResult = run(['task', 'create', 'Review a task executed by Claude', '--description', 'Review implementation evidence.', '--priority', 'medium']);
  assert.equal(createdResult.status, 0, createdResult.stderr);
  const id = extractId(createdResult.stdout);
  const inboxFile = path.join(ROOT, '.agents', 'tasks', 'inbox', `${id}.json`);
  const task = JSON.parse(await fs.readFile(inboxFile, 'utf8'));
  task.status = 'review';
  task.lastModel = { provider: 'claude', tier: 'neon', id: 'sonnet' };
  await fs.mkdir(path.join(ROOT, '.agents', 'tasks', 'review'), { recursive: true });
  await fs.writeFile(path.join(ROOT, '.agents', 'tasks', 'review', `${id}.json`), JSON.stringify(task, null, 2));
  await fs.rm(inboxFile, { force: true });
  const review = run(['review', id, '--dry-run']);
  assert.equal(review.status, 0, review.stderr);
  assert.match(review.stdout, /Review: antigravity\/gemini-4-carbon-high/);
});
