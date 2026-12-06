import assert from 'node:assert/strict';
import test from 'node:test';
import { planDeliberation, dispatchEligibility, executionReceipt } from '../scripts/deliberation-policy.mjs';
import { createQuestioning, transitionQuestioning as step } from '../scripts/questioning-policy.mjs';

const input = { level: 'full', agentQuestions: true, signals: { missingUserInformation: true } };
const pending = () => createQuestioning({}, {}, [{ key: 'hours', text: 'Hours?', impact: 'Changes feasibility' }]);
const frozen = () => step(step(pending(), { type: 'finish' }), { type: 'freeze' });
const q = (extra = {}) => ({ id: 'q', role: 'questioner', valid: true, isolated: true, ...extra });
const c = (extra = {}) => ({ id: 'c', role: 'candidate', valid: true, isolated: true, briefRevision: 0, ...extra });
const r = (extra = {}) => ({ id: 'r', role: 'reviewer', valid: true, isolated: true, fresh: true, independent: true, briefRevision: 0, ...extra });

test('agent questions consume the same cap without changing default Full', () => {
  assert.deepEqual(planDeliberation({ level: 'full' }).allocated, { candidates: 3, reviewers: 1 });
  for (const [cap, wanted] of [[4, { candidates: 2, reviewers: 1, questioners: 1 }],
    [3, { candidates: 1, reviewers: 1, questioners: 1 }], [2, { candidates: 1, reviewers: 1, questioners: 0 }]]) {
    assert.deepEqual(planDeliberation({ ...input, maxWorkers: cap }).allocated, wanted);
  }
  for (const level of ['direct', 'mini']) {
    const plan = planDeliberation({ ...input, level });
    assert.equal(plan.allocated.questioners, 0);
    assert.equal(dispatchEligibility(plan, [], 'questioner').allowed, false);
  }
});

test('optional controls never infer delegation from quotes, off, routine or missing native input', () => {
  for (const extra of [{ questioning: 'off' }, { maxQuestions: 0 }, { interactionAvailable: false },
    { storageOnly: true }, { signals: { routine: true, missingUserInformation: true } },
    { signals: { missingUserInformation: false } }]) {
    assert.equal(planDeliberation({ ...input, ...extra }).allocated.questioners, 0);
  }
  assert.throws(() => planDeliberation({ level: 'direct', maxQuestions: -1 }), /integer/);
  assert.equal(planDeliberation({ directPrefix: true, maxQuestions: -1, agentQuestions: 1 }).tier, 'direct');
});

test('questioner cannot be retried, consume review reservation, or establish Full alone', () => {
  const plan = planDeliberation(input);
  assert.equal(dispatchEligibility(plan, [], 'questioner').allowed, true);
  assert.equal(dispatchEligibility(plan, [q({ valid: false })], 'questioner').allowed, false);
  assert.equal(dispatchEligibility(plan, [q()], 'candidate').allowed, false);
  assert.equal(dispatchEligibility(plan, [q()], 'reviewer', undefined, { interview: frozen() }).allowed, false);
  const receipt = executionReceipt(plan, [q(), r()], { interview: frozen() });
  assert.equal(receipt.tier, 'mini');
  assert.equal(receipt.totalLaunches, 2);
  assert.equal(receipt.launched.questioners, 1);
});

test('fresh final candidates wait for closed interview and match current brief revision', () => {
  const plan = planDeliberation(input);
  let interview = pending();
  assert.equal(dispatchEligibility(plan, [q()], 'candidate', undefined, { interview }).allowed, false);
  interview = step(step(interview, { type: 'finish' }), { type: 'freeze' });
  assert.equal(dispatchEligibility(plan, [q()], 'candidate', undefined, { interview }).allowed, true);
  assert.equal(executionReceipt(plan, [q(), c(), r()], { interview }).tier, 'full');
  assert.equal(executionReceipt(plan, [q(), c({ briefRevision: 99 }), r()], { interview }).tier, 'mini');
  interview = step(interview, { type: 'correct', id: 'q-1', answer: '2' });
  assert.equal(executionReceipt(plan, [q(), c(), r()], { interview }).tier, 'mini');
  assert.equal(executionReceipt(plan, [q(), c({ briefRevision: 1 }), r({ briefRevision: 1 })], { interview }).tier, 'full');
});

test('late corrections and review attempts never reopen generation or inherit old review', () => {
  const plan = planDeliberation(input);
  let interview = step(frozen(), { type: 'review' });
  assert.equal(dispatchEligibility(plan, [q(), c()], 'candidate', undefined, { interview }).allowed, false);
  interview = step(interview, { type: 'correct', id: 'q-1', answer: 'changed' });
  assert.equal(executionReceipt(plan, [q(), c(), r()], { interview }).tier, 'mini');
  assert.equal(dispatchEligibility(plan, [q(), c(), r({ valid: false })], 'candidate', undefined, { interview: frozen() }).allowed, false);
});

test('explicit preflight recovery is open but legacy/completed ledgers stay closed', () => {
  const plan = planDeliberation(input);
  const resumed = planDeliberation({ ...input, signals: { routine: true } }, { plan, launches: [q()], phase: 'preflight' });
  assert.equal(resumed.tier, 'full');
  assert.equal(dispatchEligibility(resumed, [q()], 'candidate', undefined, { interview: frozen() }).allowed, true);
  assert.throws(() => dispatchEligibility(resumed, [], 'candidate', undefined, { interview: frozen() }), /ledger|retain/i);
  const closed = planDeliberation(input, { plan, launches: [q(), c(), r()], independentResultIds: ['c', 'r'], phase: 'closed' });
  assert.equal(dispatchEligibility(closed, [q(), c(), r()], 'candidate', undefined, { interview: frozen() }).allowed, false);
  const legacy = planDeliberation(input, { plan, launches: [q()] });
  assert.equal(dispatchEligibility(legacy, [q()], 'candidate').allowed, false);
});

test('questioner Super settings and coverage require actual independent proof', () => {
  const metadata = { provider: 'test', inherited: { model: 'one', effort: 'high' },
    models: [{ id: 'one', provider: 'test', efforts: ['high'] }] };
  const plan = planDeliberation({ ...input, level: 'super', candidates: 1, reviewers: 1, maxWorkers: 3,
    inference: { defaults: { model: 'one', effort: 'high' } }, capabilities: { inference: metadata } });
  const proof = { provider: 'test', model: 'one', effort: 'high', providerVerified: true, modelVerified: true, effortVerified: true };
  const launches = [q({ slot: 'questioner-1', ...proof }), c({ slot: 'candidate-1', ...proof }), r({ slot: 'reviewer-1', ...proof })];
  assert.equal(executionReceipt(plan, launches, { interview: frozen() }).tier, 'super');
  assert.equal(executionReceipt(plan, [q({ slot: 'questioner-1' }), ...launches.slice(1)], { interview: frozen() }).tier, 'full');
  assert.equal(executionReceipt(plan, [q({ slot: 'questioner-1', ...proof, effort: 'wrong' }), ...launches.slice(1)], { interview: frozen() }).tier, 'full');
  assert.throws(() => planDeliberation({ ...input, level: 'super', inference: { agents: { 'questioner-2': { model: 'one' } } } }), /slot/);
});

test('explicit closed plan dominates misleading preflight metadata', () => {
  const plan = { ...planDeliberation(input), phase: 'closed' };
  assert.equal(dispatchEligibility(plan, [q()], 'candidate', undefined, { interview: frozen() }).allowed, false);
  assert.throws(() => planDeliberation(input, { plan, launches: [q()], phase: 'preflight' }), /closed/);
});

test('questioners cannot masquerade as fresh reviewers after generation', () => {
  const plan = planDeliberation(input);
  const bad = q({ fresh: true, independent: true });
  const receipt = executionReceipt(plan, [c(), bad, r()], { interview: frozen() });
  assert.equal(receipt.valid.questioners, 0);
});

test('actual old-format 0.2.2 plans recover without new questioning fields and never replay', () => {
  const old = planDeliberation({ level: 'full' });
  delete old.questioning;
  const recovered = planDeliberation({ level: 'full' }, { plan: old, launches: [c(), r()], independentResultIds: ['c', 'r'] });
  assert.equal(recovered.tier, 'full');
  assert.equal(dispatchEligibility(recovered, [c(), r()], 'candidate').allowed, false);
});

test('closed questioning recovery carries current revision evidence before classifying its tier', () => {
  const plan = planDeliberation(input);
  const interview = frozen();
  const launches = [q(), c(), r()];
  const recovered = planDeliberation(input, { plan, launches, phase: 'closed', interview, independentResultIds: ['c', 'r'] });
  assert.equal(recovered.tier, 'full');
  const without = planDeliberation(input, { plan, launches, phase: 'closed', independentResultIds: ['c', 'r'] });
  assert.equal(executionReceipt(without, launches, { interview }).tier, 'full');
  assert.equal(executionReceipt(recovered, launches).questioning.reviewedBriefRevision, 0);
  const changed = step(step(interview, { type: 'review' }), { type: 'correct', id: 'q-1', answer: 'Changed' });
  assert.equal(executionReceipt(recovered, launches, { interview: changed }).tier, 'mini');
});

test('a late pending candidate cannot relabel its frozen dispatch revision after recovery', () => {
  const plan = planDeliberation(input);
  const recorded = [q(), c({ valid: undefined })];
  const resumed = planDeliberation(input, { plan, launches: recorded, phase: 'generation' });
  const changed = step(frozen(), { type: 'correct', id: 'q-1', answer: 'New premise' });
  assert.throws(() => executionReceipt(resumed, [q(), c({ briefRevision: 1 }), r({ briefRevision: 1 })], { interview: changed }), /ledger|revision/);
});

test('a stale successful Super slot permits a counted replacement before review with the frozen profile', () => {
  const metadata = { provider: 'test', inherited: { model: 'one', effort: 'high' }, models: [{ id: 'one', provider: 'test', efforts: ['high'] }] };
  const plan = planDeliberation({ level: 'super', questioning: 'on', candidates: 1, reviewers: 1, maxWorkers: 4,
    inference: { defaults: { model: 'one', effort: 'high' } }, capabilities: { inference: metadata } });
  const proof = { provider: 'test', model: 'one', effort: 'high', providerVerified: true, modelVerified: true, effortVerified: true };
  const old = c({ slot: 'candidate-1', ...proof });
  const interview = step(frozen(), { type: 'correct', id: 'q-1', answer: 'New premise' });
  assert.equal(dispatchEligibility(plan, [old], 'candidate', 'candidate-1', { interview }).allowed, true);
  const launches = [old, c({ id: 'replacement', slot: 'candidate-1', briefRevision: 1, ...proof }), r({ slot: 'reviewer-1', briefRevision: 1, ...proof })];
  assert.equal(executionReceipt(plan, launches, { interview }).tier, 'super');
  assert.equal(executionReceipt(plan, launches, { interview }).totalLaunches, 3);
});

test('zero-launch routing after a closed interview does not allocate another question proposer', () => {
  const plan = planDeliberation({ ...input, interview: frozen() });
  assert.equal(plan.questioning.enabled, true);
  assert.equal(plan.allocated.questioners, 0);
  assert.deepEqual(plan.allocated, { candidates: 3, reviewers: 1, questioners: 0 });
});

test('independent question coverage follows completed context proof, not requested roles or final tier', () => {
  const plan = planDeliberation(input);
  const unverified = executionReceipt(plan, [q({ isolated: false }), c({ isolated: false }), r({ isolated: false })], { interview: frozen() });
  assert.equal(unverified.tier, 'mini');
  assert.equal(unverified.totalLaunches, 3);
  assert.equal(unverified.questioning.independentQuestioners, 0);
  assert.equal(unverified.workerProvenance, 'isolation-unverified');
  assert.equal(unverified.provenance, 'internal-simulation');
  const verifiedQuestionOnly = executionReceipt(plan, [q(), c({ valid: false }), r()], { interview: frozen() });
  assert.equal(verifiedQuestionOnly.tier, 'mini');
  assert.equal(verifiedQuestionOnly.questioning.independentQuestioners, 1);
});

test('agent questions preserve multiple reviewer reservations at each cap boundary', () => {
  for (const [cap, candidates, reviewers, questioners] of [
    [2, 1, 1, 0], [3, 1, 2, 0], [4, 1, 2, 1],
    [5, 2, 2, 1], [6, 3, 2, 1], [7, 3, 2, 1],
  ]) {
    const plan = planDeliberation({ ...input, reviewers: 2, maxWorkers: cap });
    assert.deepEqual(plan.allocated, { candidates, reviewers, questioners }, `cap ${cap}`);
    assert.deepEqual(plan.targets, { candidates: 3, reviewers: 2, questioners: 1 });
    assert.equal(plan.maxWorkers, cap);
    assert.equal(dispatchEligibility(plan, [], 'questioner').allowed, questioners === 1);
  }
});

test('failed proposer keeps frozen slots and both reviews instead of refunding a candidate', () => {
  const plan = planDeliberation({ ...input, reviewers: 2, maxWorkers: 4 });
  const before = structuredClone(plan);
  const interview = frozen();
  const attempts = [q({ valid: false })];
  assert.equal(dispatchEligibility(plan, attempts, 'questioner').allowed, false);
  assert.equal(dispatchEligibility(plan, attempts, 'candidate', undefined, { interview }).allowed, true);
  attempts.push(c());
  assert.equal(dispatchEligibility(plan, attempts, 'candidate', undefined, { interview }).allowed, false);
  assert.equal(dispatchEligibility(plan, attempts, 'reviewer', undefined, { interview }).allowed, true);
  attempts.push(r({ id: 'r1' }));
  assert.equal(dispatchEligibility(plan, attempts, 'reviewer', undefined, { interview }).allowed, true);
  attempts.push(r({ id: 'r2' }));
  const receipt = executionReceipt(plan, attempts, { interview });
  assert.equal(receipt.tier, 'full');
  assert.equal(receipt.totalLaunches, 4);
  assert.deepEqual(receipt.launched, { candidates: 1, reviewers: 2, questioners: 1 });
  assert.deepEqual(receipt.valid, { candidates: 1, reviewers: 2, questioners: 0 });
  assert.deepEqual(plan, before);
  for (const role of ['questioner', 'candidate', 'reviewer']) {
    assert.equal(dispatchEligibility(plan, attempts, role, undefined, { interview }).allowed, false);
  }
});

test('unknown reviewer outcome occupies its target; confirmed failure alone permits replacement', () => {
  const request = { level: 'full', questioning: 'on', candidates: 1, reviewers: 1, maxWorkers: 4 };
  const plan = planDeliberation(request);
  const interview = frozen();
  const attempts = [c(), r({ valid: undefined })];
  const snapshot = structuredClone(attempts);
  for (const role of ['candidate', 'reviewer']) {
    assert.equal(dispatchEligibility(plan, attempts, role, undefined, { interview }).allowed, false);
  }
  assert.equal(executionReceipt(plan, attempts, { interview }).tier, 'mini');
  assert.deepEqual(attempts, snapshot);

  const failed = [c(), r({ valid: false })];
  assert.equal(dispatchEligibility(plan, failed, 'candidate', undefined, { interview }).allowed, false);
  assert.equal(dispatchEligibility(plan, failed, 'reviewer', undefined, { interview }).allowed, true);
  failed.push(r({ id: 'replacement' }));
  assert.equal(executionReceipt(plan, failed, { interview }).tier, 'full');
  assert.equal(executionReceipt(plan, failed, { interview }).totalLaunches, 3);

  // Missing phase evidence is conservative recovery, not proof the timed-out call never ran.
  for (const phase of [undefined, 'closed']) {
    const recovered = planDeliberation(request, { plan, launches: attempts, phase, interview });
    for (const role of ['candidate', 'reviewer']) {
      assert.equal(dispatchEligibility(recovered, attempts, role, undefined, { interview }).allowed, false);
    }
    assert.equal(executionReceipt(recovered, attempts).totalLaunches, 2);
  }
});

test('correction between review dispatch and failure invalidates credit without reopening generation', () => {
  // An unfilled candidate target and spare capacity make the phase guard decisive.
  const plan = planDeliberation({ ...input, candidates: 2, reviewers: 1, maxWorkers: 5 });
  const dispatched = frozen();
  const reviewing = step(dispatched, { type: 'review' });
  const corrected = step(reviewing, { type: 'correct', id: 'q-1', answer: 'changed constraint' });
  const attempts = [q(), c(), r({ valid: false })];
  const snapshot = structuredClone(attempts);
  assert.equal(dispatchEligibility(plan, attempts, 'candidate', undefined, { interview: corrected }).allowed, false);
  // Even the old brief cannot turn a failed review dispatch back into generation.
  assert.equal(dispatchEligibility(plan, attempts, 'candidate', undefined, { interview: dispatched }).allowed, false);
  const receipt = executionReceipt(plan, attempts, { interview: corrected });
  assert.equal(receipt.tier, 'mini');
  assert.equal(receipt.totalLaunches, 3);
  assert.equal(receipt.valid.candidates, 0);
  assert.equal(receipt.valid.reviewers, 0);
  assert.deepEqual(attempts, snapshot);
  assert.equal(attempts[1].briefRevision, dispatched.frozenRevision);
  assert.notEqual(attempts[1].briefRevision, corrected.revision);
});
