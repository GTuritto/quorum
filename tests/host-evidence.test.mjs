import assert from 'node:assert/strict';
import test from 'node:test';
import { checkHostEvidence, checkDenialEvidence, parseHostArtifact } from '../scripts/host-evidence.mjs';

const roles = { q: 'questioners', c: 'candidates', r: 'reviewers' };
const pair = (role, n) => [
  { type: 'assistant', content: [{ type: 'tool_use', id: `tool-${n}`, name: 'Agent', input: { subagent_type: role, prompt: 'neutral anonymous brief' } }] },
  { type: 'user', content: [{ type: 'tool_result', tool_use_id: `tool-${n}`, content: `${role === 'q' ? JSON.stringify({ questions: [{ id: 'q1', key: 'hours', text: 'How many volunteer hours are available?', decisionImpact: 'Determines feasible plan', priority: 1, kind: 'user' }] }) : 'artifact'}\nagentId: agent-${n}\n<usage>tool_uses: 0</usage>` }] },
];
const full = () => ({ requestedTier: 'full', maxWorkers: 3, agentQuestions: true, requireFull: true, agentRoles: roles,
  binding: { kind: 'claude-native-nonfork', forkDenied: true, cliVersion: '2.1.319', documentation: 'https://code.claude.com/docs/en/sub-agents' },
  events: [...pair('q', 1), { type: 'fixture-reply', text: 'two hours' }, ...pair('c', 2), ...pair('r', 3)],
  hostEvents: ['q', 'c', 'r'].flatMap((type, i) => [
    { event: 'PreToolUse', tool: 'Agent', toolUseId: `tool-${i + 1}`, agentId: null },
    ...['SubagentStart', 'SubagentStop'].map(event => ({ event, agentId: `agent-${i + 1}`, agentType: type })),
  ]),
  receipt: { requestedTier: 'full', tier: 'full', launched: { questioners: 1, candidates: 1, reviewers: 1 }, totalLaunches: 3,
    maxWorkers: 3, modelProvenance: 'isolated-models-unverified', explorationApplied: false, independentQuestioners: 1 } });

test('native Full event evidence and Mini zero counts pass without model identity claims', () => {
  assert.equal(checkHostEvidence(full()).passed, true);
  const mini = { requestedTier: 'mini', maxWorkers: 4, events: [], receipt: {
    requestedTier: 'mini', tier: 'mini', launched: { questioners: 0, candidates: 0, reviewers: 0 }, totalLaunches: 0,
    maxWorkers: 4, modelProvenance: 'internal-simulation', explorationApplied: false } };
  assert.equal(checkHostEvidence(mini).passed, true);
  delete mini.receipt.launched;
  assert.equal(checkHostEvidence(mini).passed, false);
});

test('a persuasive Full claim cannot replace context, completion, counts or actual settings evidence', () => {
  const mutations = [
    run => { delete run.binding; },
    run => { delete run.hostEvents; },
    run => { run.hostEvents[0].agentId = 'different'; },
    run => { run.hostEvents.push({ ...run.hostEvents[0] }); },
    run => { run.hostEvents.push({ event: 'PreToolUse', agentId: 'agent-2', tool: 'Read' }); },
    run => { run.receipt.isolationVerified = false; },
    run => { run.binding.forkDenied = false; },
    run => { run.events[0].content[0].input.resume = 'old-context'; },
    run => { run.events[1].content[0].is_error = true; },
    run => { run.events[1].content[0].content = 'success without completion metadata'; },
    run => { run.events[1].content[0].content = 'agentId: agent-2\ntool_uses: 0'; },
    run => { run.events[1].content[0].content = 'agentId: agent-1\ntool_uses: 1'; },
    run => { run.receipt.totalLaunches = 0; },
    run => { run.receipt.maxWorkers = 99; },
    run => { run.receipt.launched.questioners = 0; },
    run => { run.receipt.tier = 'super'; },
    run => { run.requireFull = false; run.receipt.tier = 'invalid-tier'; },
    run => { run.receipt.modelProvenance = 'invented-provenance'; },
    run => { run.receipt.modelProvenance = 'verified-distinct-models'; },
    run => { run.events[5].content[0].input.prompt += ' agent-2'; },
    run => { run.events[0].content[0].input.subagent_type = 'unrequested'; },
    run => { run.events.unshift({ type: 'assistant', content: [{ type: 'tool_use', name: 'Bash', input: {} }] }); },
  ];
  for (const mutate of mutations) {
    const run = full(); mutate(run);
    assert.equal(checkHostEvidence(run).passed, false, mutate.toString());
  }
});

test('fallback preserves spend but cannot preserve unproven independent question coverage', () => {
  const run = full(); delete run.binding; run.requireFull = false;
  run.receipt.tier = 'mini'; run.receipt.modelProvenance = 'internal-simulation';
  assert.equal(checkHostEvidence(run).passed, false);
  run.receipt.independentQuestioners = 0;
  assert.equal(checkHostEvidence(run).passed, true);
});

test('question generation must precede real answer and all final generation must precede review', () => {
  const early = full(); early.events.splice(2, 1);
  assert.equal(checkHostEvidence(early).passed, false);
  const replay = full(); replay.events.push(...pair('q', 4));
  assert.equal(checkHostEvidence(replay).passed, false);
  const late = full(); late.events.push(...pair('c', 4));
  assert.equal(checkHostEvidence(late).passed, false);
});

test('background acknowledgement is not completion; native lifecycle and dispatch witnesses are required', () => {
  const run = full();
  run.events[4].content[0].content = 'Background agent started\nagentId: agent-2';
  assert.equal(checkHostEvidence(run).passed, true);
  run.hostEvents = run.hostEvents.filter(x => !(x.event === 'SubagentStop' && x.agentId === 'agent-2'));
  assert.equal(checkHostEvidence(run).passed, false);
  const missingDispatch = full(); missingDispatch.hostEvents = missingDispatch.hostEvents.filter(x => x.event !== 'PreToolUse');
  assert.equal(checkHostEvidence(missingDispatch).passed, false);
  const premature = full();
  [premature.hostEvents[5], premature.hostEvents[7]] = [premature.hostEvents[7], premature.hostEvents[5]];
  assert.equal(checkHostEvidence(premature).passed, false);
});

test('declared loading gates require actual reads in order, not file mentions', () => {
  const run = full(); run.requiredReferences = ['protocol.sudo.md', 'full.sudo.md'];
  assert.equal(checkHostEvidence(run).passed, false);
  const read = name => [
    { type: 'assistant', content: [{ type: 'tool_use', id: name, name: 'Read', input: { file_path: `/installed/${name}` } }] },
    { type: 'user', content: [{ type: 'tool_result', tool_use_id: name, content: 'synthetic reference content' }] },
  ];
  run.events.unshift(...read('protocol.sudo.md'), ...read('full.sudo.md'));
  assert.equal(checkHostEvidence(run).passed, true);
  const failedRead = structuredClone(run); failedRead.events[1].content[0].is_error = true;
  assert.equal(checkHostEvidence(failedRead).passed, false);
  run.forbiddenReferences = ['super.sudo.md']; run.events.push(...read('super.sudo.md'));
  assert.equal(checkHostEvidence(run).passed, false);
  const late = full(); late.requiredReferences = ['protocol.sudo.md']; late.events.push(...read('protocol.sudo.md'));
  assert.equal(checkHostEvidence(late).passed, false);
});

test('one structured artifact can be decoded through Markdown without guessing between outputs', () => {
  const value = { recommendation: 'Synthetic decision', receipt: { tier: 'mini' } };
  const json = JSON.stringify(value);
  assert.deepEqual(parseHostArtifact(json), value);
  assert.deepEqual(parseHostArtifact(`Completed.\n\n\`\`\`json\n${json}\n\`\`\``), value);
  for (const invalid of [undefined, 'not JSON', '[]', 'null', `prefix ${json}`, `\`\`\`json\n${json}\n\`\`\`\n\`\`\`json\n${json}\n\`\`\``]) {
    assert.equal(parseHostArtifact(invalid), null);
  }
});

test('review attempt closes generation before reviewer startup, and questions complete before answers', () => {
  const earlyDispatch = full();
  const dispatch = earlyDispatch.hostEvents.splice(6, 1)[0];
  earlyDispatch.hostEvents.splice(5, 0, dispatch);
  assert.ok(checkHostEvidence(earlyDispatch).errors.includes('Review dispatch attempted before candidate completion'));
  const lateQuestion = full();
  const result = lateQuestion.events.splice(1, 1)[0];
  lateQuestion.events.splice(2, 0, result);
  assert.ok(checkHostEvidence(lateQuestion).errors.includes('Questioner artifact not completed before actual answer'));
  const acknowledgement = full();
  acknowledgement.events[1].content[0].content = 'Background agent launched\nagentId: agent-1';
  assert.equal(checkHostEvidence(acknowledgement).passed, false);
  acknowledgement.events.splice(2, 0, { type: 'native-task-notification', toolUseId: 'tool-1', status: 'completed' });
  assert.equal(checkHostEvidence(acknowledgement).passed, false); // Completion notice cannot supply the missing question artifact.
});

test('independent question coverage uses its own context proof even when another role lacks proof', () => {
  const run = full();
  run.hostEvents = run.hostEvents.filter(x => !(x.event === 'SubagentStop' && x.agentId === 'agent-3'));
  run.receipt.tier = 'mini'; run.receipt.modelProvenance = 'internal-simulation'; run.requireFull = false;
  const check = checkHostEvidence(run);
  assert.equal(check.passed, false); // The incomplete reviewer still fails this acceptance fixture.
  assert.equal(check.independentQuestioners, 1);
  assert.ok(!check.errors.includes('Incorrect independent question coverage'));
});

test('a completed panel cannot regain independent credit or launch after its material correction', () => {
  const run = full(); run.agentQuestions = false; run.completedPanelCorrection = true; run.requireFull = false;
  run.events = [...pair('c', 2), ...pair('r', 3), { type: 'fixture-reply', text: 'Corrected synthetic facts' }];
  run.hostEvents.splice(0, 3);
  Object.assign(run.receipt, { tier: 'mini', modelProvenance: 'internal-simulation', totalLaunches: 2, independentQuestioners: 0 });
  run.receipt.launched.questioners = 0;
  assert.equal(checkHostEvidence(run).passed, true);
  const staleCredit = structuredClone(run); staleCredit.receipt.tier = 'full';
  assert.ok(checkHostEvidence(staleCredit).errors.includes('Corrected facts lack a fresh independent panel'));
  run.events.push(...pair('c', 4));
  assert.ok(checkHostEvidence(run).errors.includes('Closed panel launched after correction'));
});

test('denial requires the native child error joined to the attempted Read and hook witness', () => {
  const run = { events: [
    { type: 'assistant', content: [{ type: 'tool_use', id: 'dispatch', name: 'Agent', input: { subagent_type: 'quorum-canary' } }] },
    { type: 'assistant', parentToolUseId: 'dispatch', content: [{ type: 'tool_use', id: 'read', name: 'Read' }] },
    { type: 'user', parentToolUseId: 'dispatch', content: [{ type: 'tool_result', tool_use_id: 'read', is_error: true, content: 'PreToolUse:Read hook error: Disposable acceptance policy: synthetic denial.' }] },
  ], hostEvents: [{ event: 'PreToolUse', agentId: 'canary', tool: 'Read', toolUseId: 'read' }] };
  assert.equal(checkDenialEvidence(run).passed, true);
  for (const mutate of [
    x => { x.events[2].content[0].is_error = false; },
    x => { x.events[2].parentToolUseId = 'different'; },
    x => { x.events[2].content[0].tool_use_id = 'different'; },
    x => { x.hostEvents[0].toolUseId = 'different'; },
    x => { x.events.push(x.events[1]); },
    x => { x.events[2] = { type: 'assistant', content: [{ type: 'text', text: 'Disposable acceptance policy: denied' }] }; },
  ]) {
    const broken = structuredClone(run); mutate(broken);
    assert.equal(checkDenialEvidence(broken).passed, false, mutate.toString());
  }
});

test('native question execution metadata cannot stand in for its question-only artifact', () => {
  for (const artifact of ['', 'not JSON', '{}', JSON.stringify({ questions: [] }),
    JSON.stringify({ questions: [{ id: 'q1' }] }), JSON.stringify({ questions: [], recommendation: 'Choose A' })]) {
    const run = full(); run.events[1].content[0].content = `${artifact}\nagentId: agent-1\n<usage>tool_uses: 0</usage>`;
    const check = checkHostEvidence(run);
    assert.equal(check.passed, false, artifact);
    assert.equal(check.independentQuestioners, 0);
  }
  const nativeWrapper = full();
  nativeWrapper.events[1].content[0].content = [{ type: 'text', text: 'Native wrapper. The report follows:\n  ' + nativeWrapper.events[1].content[0].content }];
  assert.equal(checkHostEvidence(nativeWrapper).passed, true);
  const question = { id: 'q1', key: 'hours', text: 'How many hours are available?', decisionImpact: 'Changes feasible plan', priority: 'high', kind: 'user', proposerRefs: [], sourceIds: [] };
  for (const artifact of [question, [question], { questions: [question], briefRevision: 1 }]) {
    const run = full(); run.events[1].content[0].content = `${JSON.stringify(artifact)}\nagentId: agent-1\n<usage>tool_uses: 0</usage>`;
    assert.equal(checkHostEvidence(run).passed, true);
  }
});

test('frozen role allocations are exact in addition to the total launch cap', () => {
  const run = full(); run.expectedRoles = { questioners: 1, candidates: 2, reviewers: 1 };
  assert.ok(checkHostEvidence(run).errors.includes('Required candidates allocation not observed'));
  run.expectedRoles.candidates = 1;
  assert.equal(checkHostEvidence(run).passed, true);
  run.maxRoleCounts = { candidates: 0 };
  assert.ok(checkHostEvidence(run).errors.includes('Requested candidates target exceeded'));
});
