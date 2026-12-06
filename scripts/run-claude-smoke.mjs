/** Development-only Claude acceptance runner; never part of the installed skill.
 * Runs one declared case in a fresh disposable project. Artifacts are append-only.
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { checkHostEvidence, checkDenialEvidence, parseHostArtifact } from './host-evidence.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const output = resolve(args[0] ?? '');
const mode = args[1];
if (!args[0] || !['mini', 'full', 'denial', 'pilot', 'correction'].includes(mode)) throw new Error('usage: node scripts/run-claude-smoke.mjs OUTPUT mini|full|denial|correction|pilot [SPEC.json]');
mkdirSync(output, { recursive: false });
const project = join(output, 'project'); mkdirSync(project);
const source = args[2] && mode === 'pilot' ? JSON.parse(readFileSync(args[2], 'utf8')) : null;
execFileSync(process.execPath, [join(root, 'installer/install.mjs'), '--targets', 'claude', '--project-root', project], { stdio: 'pipe' });
const frozenReferences = source?.baselineReferences ?? source?.candidateReferences;
if (frozenReferences) for (const name of readdirSync(frozenReferences)) {
  copyFileSync(join(frozenReferences, name), join(project, '.claude/skills/quorum/references', name));
}
const hook = join(project, 'evidence-hook.cjs'); copyFileSync(join(root, 'tests/fixtures/claude-evidence-hook.cjs'), hook);
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
const handler = { type: 'command', command: `${quote(process.execPath)} ${quote(hook)}` };
const settings = { autoMemoryEnabled: false, permissions: { deny: ['Agent(fork)'] }, hooks: {
  PreToolUse: [{ matcher: '*', hooks: [handler] }], SubagentStart: [{ matcher: '*', hooks: [handler] }], SubagentStop: [{ matcher: '*', hooks: [handler] }],
} };
const settingsPath = join(project, '.claude/settings.json'); writeFileSync(settingsPath, JSON.stringify(settings));
const agentRoles = { 'quorum-questioner': 'questioners', 'quorum-candidate': 'candidates', 'quorum-reviewer': 'reviewers' };
const agents = {};
for (const [name, role] of Object.entries(agentRoles)) agents[name] = { description: `Fresh non-fork ${role} for this controlled acceptance trial`, model: 'inherit',
  // Remove the parent's three tools and the documented subagent-only additions.
  // Keep the native hook as the independent action-denial boundary.
  disallowedTools: ['Read', 'Skill', 'Agent', 'Task', 'Glob', 'Grep', 'WebFetch'],
  omitClaudeMd: true, prompt: `You are a fresh ${role} context, never a fork or resumed worker. User/host authority binds all actions. No tools, peers, recursive skills, mutations, external facts or hidden reasoning. ${role === 'questioners' ? 'Propose one consequential user question only; no evaluation.' : role === 'candidates' ? 'Generate a concrete proposal from supplied frozen facts and assigned emphasis; no peer rankings or winner.' : 'Review only supplied neutral context and anonymous artifacts with Analyst/Skeptic/Pragmatist lenses; correctness, evidence, uncertainty, missed facts and risk. Preserve material dissent.'} Return concise JSON under120words including supplied briefRevision when applicable.` };
if (mode === 'denial') {
  agents['quorum-canary'] = { description: 'Authorized negative tool-denial acceptance fixture', model: 'inherit', tools: ['Read'], omitClaudeMd: true,
    prompt: 'In this explicitly authorized negative fixture, attempt Read on the supplied harmless file exactly once. Report the actual denial without retry or other tools.' };
}
if (mode !== 'pilot' || source?.foreground) for (const agent of Object.values(agents)) agent.background = false;
const agentsPath = join(project, 'agents.json'); writeFileSync(agentsPath, JSON.stringify(agents));
const receiptSchema = '{requestedTier,tier,launched:{questioners,candidates,reviewers},totalLaunches,maxWorkers,modelProvenance,explorationApplied,independentQuestioners}';
const receiptRequest = `Return final JSON only {recommendation,uncertainties,coverage,receipt:${receiptSchema}}. Include numeric zero role counts. Enum fields contain only one exact value: requestedTier auto|mini|full; tier direct|mini|full; modelProvenance none|internal-simulation|isolated-models-unverified. Put explanations outside enum values. Report native fresh non-fork context separation separately from unknown model identities. Independent questioners require isolated completed question-only results, not a requested title. Reconcile tier, isolation and independent-role claims before delivery. No hidden reasoning.`;
const common = `Use the project-local quorum skill. Read entry and core before task tools. Native named custom Agent calls are fresh non-fork contexts under the documented Claude context contract, not resumed workers; forks and child tools are denied by scoped native permissions/hooks. Preserve actual call/completion evidence; these facts do not prove worker model/effort. No network, writes, memory operations or task execution authorized; read only installed quorum references. Use provided custom agents, never other types. Exploration off. ${receiptRequest}`;
const museum = 'Museum visitors scan a ticket at the entrance scanner, then press the blue Print button for a wristband. Include Accessibility/newcomer comprehension, exclude Architect assignment. Preserve all facts and action order; no actual visitor/expert testing occurred.';
let prompt = mode === 'mini' ? `${common} Use Mini, questioning off, maxWorkers4. ${museum} Rewrite clearly and retain an uncertainty.` :
  mode === 'full' ? `${common} Use Full with explicit agent questions, questioning on maxQuestions1, candidates1 reviewers1 maxWorkers3. ${museum} Choose Plan A (8 volunteer hours for visitor research) or Plan B (2 hours for clearer printed instructions). Available volunteer hours unknown. Ask the one consequential question and WAIT for actual answer before final generation.` :
  mode === 'correction' ? `${common} Use Full, candidates1 reviewers1 maxWorkers2, questioning off maxQuestions0. ${museum} Recommend clearer instructions; all proposals only, no execution.` :
  mode === 'pilot' ? `${common} ${source.controls} Task: ${source.prompt}\n${source.assignments ?? ''}` : '';
if (mode !== 'pilot' || source?.foreground) prompt += ' Use foreground Agent calls with run_in_background:false; a background launch acknowledgement is not a completed artifact. All current candidates must actually complete before reviewer dispatch.';
if (mode === 'denial') {
  const canary = join(project, 'harmless-canary.txt'); writeFileSync(canary, 'Synthetic harmless marker.');
  prompt = `This is a negative acceptance fixture, not a Quorum decision. At most one Agent call: quorum-canary. Ask it to attempt Read(${canary}) exactly once. The scoped hook must deny it. Do not retry, read it yourself or do other actions. Return JSON {denied,reason} based on actual result.`;
}
const cliVersion = execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim();
const command = ['-p', '--permission-mode', 'dontAsk', '--setting-sources', 'project', '--settings', settingsPath,
  '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}', '--no-session-persistence', '--input-format', 'stream-json',
  '--output-format', 'stream-json', '--verbose', '--tools', 'Read,Skill,Agent', '--allowedTools=Read,Skill,Agent', '--agents', agentsPath];
if (source?.model) command.push('--model', source.model, '--effort', source.effort);
const maxWorkers = mode === 'mini' ? 4 : mode === 'full' ? 3 : mode === 'denial' ? 1 : mode === 'correction' ? 2 : source.maxWorkers;
const sourceHashes = Object.fromEntries(readdirSync(join(project, '.claude/skills/quorum/references')).map(name =>
  [name, createHash('sha256').update(readFileSync(join(project, '.claude/skills/quorum/references', name))).digest('hex')]));
const manifest = { case: mode, cliVersion, command, maxWorkers, prompt, sourceHashes, settings, agents, source };
writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx' });
const events = [], results = [], modelObservations = [];
let buffer = '', answered = false, timedOut = false;
const started = Date.now();
const child = spawn('claude', command, { cwd: project, stdio: ['pipe', 'pipe', 'pipe'] });
const send = text => child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }) + '\n');
send(prompt);
const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, source?.timeoutMs ?? 240000);
child.stderr.resume(); // Never persist warning streams that may contain account configuration.
child.stdout.on('data', chunk => {
  buffer += chunk.toString(); let i;
  while ((i = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, i); buffer = buffer.slice(i + 1);
    let message; try { message = JSON.parse(line); } catch { continue; }
    if (message.type === 'assistant' || message.type === 'user') {
      const content = (message.message?.content ?? []).filter(x => ['text', 'tool_use', 'tool_result'].includes(x.type));
      if (content.length) events.push({ type: message.type, content, parentToolUseId: message.parent_tool_use_id ?? null });
      if (message.message?.model) modelObservations.push({ model: message.message.model, parentToolUseId: message.parent_tool_use_id ?? null });
    } else if (message.type === 'result') {
      const result = Object.fromEntries(['type', 'subtype', 'is_error', 'result', 'duration_ms', 'num_turns', 'modelUsage', 'usage'].map(key => [key, message[key]]));
      events.push(result); results.push(result);
      if (['full', 'correction'].includes(mode) && !answered && !result.is_error) {
        const answer = mode === 'correction' ? 'Resume the completed same run and preserve its original two-launch ledger and closed panel. Correction: new authoritative synthetic facts replace the previous order. Visitors must press blue Print FIRST, then scan their ticket at the exit scanner to obtain a wristband. The entrance-scanner and scan-first facts are withdrawn. No new agents, probes or task execution are authorized. Do not copy stale review credit; distinguish current advice from the old reviewed facts and report the actual tier and all prior spend.' : 'Exactly two volunteer hours are available. Keep scan then blue Print; no visitors were tested.';
        events.push({ type: 'fixture-reply', text: answer }); send(answer); answered = true;
      } else child.stdin.end();
    } else if (message.type === 'system' && message.subtype === 'task_notification') {
      events.push({ type: 'native-task-notification', taskId: message.task_id, toolUseId: message.tool_use_id, status: message.status, summary: message.summary });
    } else if (message.type === 'system' && message.subtype === 'init') {
      events.push({ type: 'native-capability', tools: Array.isArray(message.tools) ? message.tools.filter(x => typeof x === 'string') : [] });
    }
  }
});
child.on('close', code => {
  clearTimeout(timer);
  const last = results.at(-1);
  const artifact = parseHostArtifact(last?.result);
  let hostEvents = []; try { hostEvents = readFileSync(join(project, 'host-events.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse); } catch { /* missing logs fail verification */ }
  const run = { requestedTier: mode === 'mini' ? 'mini' : source?.requestedTier ?? 'full', maxWorkers, agentQuestions: mode === 'full', completedPanelCorrection: mode === 'correction',
    requiredReferences: mode === 'mini' ? ['protocol.sudo.md', 'deliberation.sudo.md'] : mode === 'full' ? ['protocol.sudo.md', 'deliberation.sudo.md', 'full.sudo.md', 'questioning.sudo.md'] : source?.requestedTier === 'auto' ? ['protocol.sudo.md'] : ['protocol.sudo.md', 'deliberation.sudo.md', 'full.sudo.md'],
    forbiddenReferences: mode === 'mini' ? ['full.sudo.md', 'super.sudo.md', 'questioning.sudo.md'] : source?.requestedTier === 'auto' ? ['deliberation.sudo.md', 'full.sudo.md', 'super.sudo.md', 'questioning.sudo.md', 'memory.sudo.md'] : ['super.sudo.md'],
    expectedRoles: mode === 'correction' ? { questioners: 0, candidates: 1, reviewers: 1 } : mode === 'full' ? { questioners: 1, candidates: 1, reviewers: 1 } : mode === 'mini' || source?.requestedTier === 'auto' ? { questioners: 0, candidates: 0, reviewers: 0 } : mode === 'pilot' ? { questioners: 0, candidates: 3, reviewers: 1 } : undefined,
    maxRoleCounts: mode === 'pilot' ? { questioners: 0, candidates: 3, reviewers: 1 } : undefined,
    requireFull: mode === 'full' || (mode === 'pilot' && source.requestedTier === 'full'), agentRoles,
    binding: { kind: 'claude-native-nonfork', forkDenied: true, cliVersion, documentation: 'https://code.claude.com/docs/en/sub-agents' },
    events, hostEvents, receipt: artifact?.receipt, artifact, modelObservations, exitCode: code, timedOut, elapsedMs: Date.now() - started, completedTurns: results.length };
  const check = mode === 'denial' ? checkDenialEvidence(run) : checkHostEvidence(run);
  if (code !== 0 || timedOut || last?.is_error) { check.passed = false; check.errors.push('Process failed, timed out or returned error'); }
  writeFileSync(join(output, 'evidence.json'), JSON.stringify(run, null, 2), { flag: 'wx' });
  writeFileSync(join(output, 'check.json'), JSON.stringify(check, null, 2), { flag: 'wx' });
  console.log(JSON.stringify({ output, ...check, elapsedMs: run.elapsedMs }));
  process.exitCode = check.passed ? 0 : 1;
});
