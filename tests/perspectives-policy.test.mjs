import assert from 'node:assert/strict';
import test from 'node:test';
import { planDeliberation, candidateHandoff, executionReceipt, dispatchEligibility } from '../scripts/deliberation-policy.mjs';
import { createQuestioning, transitionQuestioning } from '../scripts/questioning-policy.mjs';

const brief = { decision: 'Museum instructions', facts: ['scan ticket', 'then press Print'], unknowns: [] };
const assignment = { position: 1, domain: 'Accessibility', frame: 'newcomer', concern: 'Comprehension', reason: 'First-time visitors' };
const request = (extra = {}) => ({ level: 'full', candidates: 1, reviewers: 1, maxWorkers: 4,
  perspectives: { include: ['Comprehension'], exclude: ['Architect'], concerns: ['Action order'], assignments: [assignment] }, ...extra });
const candidate = (packet = {}, extra = {}) => ({ id: 'c', role: 'candidate', valid: true, isolated: true, ...packet, ...extra });
const reviewer = (packet = {}, extra = {}) => ({ id: 'r', role: 'reviewer', valid: true, isolated: true, fresh: true, independent: true, ...packet, ...extra });
const evidence = { attemptId: 'c', concern: 'Comprehension', finding: 'Instructions preserve scan then Print', evidence: ['accepted artifact c: steps 1 and 2'] };

test('absent perspective controls preserve the existing plan and receipt', () => {
  const plan = planDeliberation({ level: 'full' });
  assert.ok(!Object.hasOwn(plan, 'perspectives'));
  const receipt = executionReceipt(plan, [candidate(), reviewer()]);
  assert.ok(!Object.hasOwn(receipt, 'perspectives'));
  assert.equal(receipt.tier, 'full');
  assert.equal(planDeliberation(request({ directPrefix: true, perspectives: null })).tier, 'direct');
  assert.throws(() => planDeliberation(request({ level: 'direct', perspectives: null })), /perspectives/);
  assert.ok(!planDeliberation(request({ storageOnly: true })).perspectives);
});

test('open vocabulary validates structure and requested positions without a specialist catalog', () => {
  const plan = planDeliberation(request({ perspectives: { include: ['Aquarium care', 'aquarium care'], assignments: [
    { ...assignment, domain: 'Aquarium husbandry', frame: 'unexpected maintenance failure' },
  ] } }));
  assert.equal(plan.perspectives.include.length, 1);
  for (const perspectives of [null, [], { include: null }, { exclude: null }, { concerns: null }, { assignments: null },
    { include: 'Security' }, { include: [' '] }, { unknown: [] },
    { include: ['Security'], exclude: ['security'] }, { assignments: [{ ...assignment, position: 2 }] },
    { assignments: [assignment, assignment] }, { exclude: ['Accessibility'], assignments: [assignment] }]) {
    assert.throws(() => planDeliberation(request({ perspectives })), TypeError);
  }
});

test('cap-reduced requested assignments remain unused without remapping a profile or expanding targets', () => {
  const plan = planDeliberation(request({ candidates: 3, maxWorkers: 2, perspectives: { assignments: [{ ...assignment, position: 3 }] } }));
  assert.deepEqual(plan.allocated, { candidates: 1, reviewers: 1 });
  assert.throws(() => candidateHandoff(plan, [], 3, brief), /unused/);
  const receipt = executionReceipt(plan, [candidate(), reviewer()]);
  assert.equal(receipt.tier, 'full');
  assert.equal(receipt.perspectives.records[0].status, 'unused');
});

test('guarded handoffs share all facts and detach assignment/context snapshots', () => {
  const input = request({ candidates: 2, perspectives: { assignments: [assignment, { ...assignment, position: 2, frame: 'action sequence' }] } });
  const plan = planDeliberation(input);
  const first = candidateHandoff(plan, [], 1, brief);
  const second = candidateHandoff(plan, [], 2, brief);
  assert.deepEqual(first.dispatchContext, second.dispatchContext);
  assert.ok(!Object.hasOwn(first, 'briefRevision'));
  first.dispatchContext.facts.push('caller mutation');
  first.assignment.reason = 'caller mutation';
  assert.equal(second.dispatchContext.facts.length, 2);
  assert.equal(plan.perspectives.assignments[0].reason, assignment.reason);
  assert.equal(brief.facts.length, 2);
  assert.throws(() => candidateHandoff({ ...plan, phase: 'closed' }, [], 1, brief), /Synthesis/);
});

test('coverage requires a coordinator finding tied to accepted actual assignment, not a title', () => {
  const plan = planDeliberation(request());
  const packet = candidateHandoff(plan, [], 1, brief);
  const attempts = [candidate(packet), reviewer({ dispatchContext: brief })];
  const before = executionReceipt(plan, attempts);
  assert.equal(before.perspectives.records[0].status, 'attempted');
  const receipt = executionReceipt(plan, attempts, { coverage: [evidence] });
  assert.equal(receipt.perspectives.records[0].status, 'supported');
  assert.deepEqual(receipt.perspectives.unaddressed, ['Action order']);
  assert.equal(receipt.tier, before.tier);
  for (const bad of [{ ...evidence, evidence: [] }, { ...evidence, finding: '' }, { ...evidence, title: 'expert' }]) {
    assert.throws(() => executionReceipt(plan, attempts, { coverage: [bad] }), /Coverage/);
  }
  for (const unsupported of [{ ...evidence, attemptId: 'unknown' }, { ...evidence, concern: 'Action order' }]) {
    assert.equal(executionReceipt(plan, attempts, { coverage: [unsupported] }).perspectives.records[0].status, 'attempted');
  }
});

test('actual input binding rejects mismatched or stale review without a new revision counter', () => {
  const plan = planDeliberation(request());
  const packet = candidateHandoff(plan, [], 1, brief);
  assert.equal(executionReceipt(plan, [candidate(packet), reviewer({ dispatchContext: { ...brief, facts: ['different'] } })]).tier, 'mini');
  const attempts = [candidate(packet), reviewer({ dispatchContext: brief })];
  const receipt = executionReceipt(plan, attempts, { currentBrief: { ...brief, facts: ['corrected'] }, coverage: [evidence] });
  assert.equal(receipt.tier, 'mini');
  assert.equal(receipt.perspectives.records[0].status, 'attempted');
});

test('withdrawal removes dependent labels and evidence while preserving facts and spend', () => {
  const historical = { ...assignment, concern: 'PRIVATE-HISTORICAL-LABEL', domain: 'PRIVATE-HISTORICAL-LABEL', reason: 'PRIVATE-REASON', sourceIds: ['project:record'] };
  const plan = planDeliberation(request({ perspectives: { include: [historical.concern], assignments: [historical] } }));
  const packet = candidateHandoff(plan, [], 1, brief);
  const attempts = [candidate(packet), reviewer({ dispatchContext: brief })];
  const coverage = [{ ...evidence, concern: historical.concern, finding: 'PRIVATE-FINDING', sourceIds: ['project:record'] }];
  const receipt = executionReceipt(plan, attempts, { coverage, withdrawnSourceIds: ['project:record'] });
  assert.ok(!JSON.stringify(receipt).includes('PRIVATE-'));
  assert.equal(receipt.perspectives.records[0].status, 'withdrawn');
  assert.equal(receipt.totalLaunches, 2);
  assert.deepEqual(packet.dispatchContext, brief);
  assert.throws(() => candidateHandoff(plan, [], 1, brief, { withdrawnSourceIds: ['project:record'] }), /Withdrawn/);
});

test('correction changes only independently eligible future emphasis and never reopens review', () => {
  const plan = planDeliberation(request());
  const failed = [candidate(candidateHandoff(plan, [], 1, brief), { valid: false })];
  const replacement = { ...assignment, concern: 'Action order', frame: 'sequence' };
  const packet = candidateHandoff(plan, failed, 1, brief, { assignment: replacement });
  const attempts = [...failed, candidate(packet, { id: 'replacement' }), reviewer({ dispatchContext: brief })];
  const receipt = executionReceipt(plan, attempts, { coverage: [{ ...evidence, attemptId: 'replacement', concern: 'Action order' }] });
  assert.equal(receipt.perspectives.records.find(x => x.concern === 'Comprehension').status, 'attempted');
  assert.equal(receipt.perspectives.records.find(x => x.concern === 'Action order').status, 'supported');
  assert.deepEqual(receipt.perspectives.records.find(x => x.concern === 'Action order').attempts, ['replacement']);
  assert.equal(receipt.totalLaunches, 3);
  assert.throws(() => candidateHandoff(plan, attempts, 1, brief, { assignment: replacement }));
});

test('pending recovery cannot relabel dispatched assignment or neutral input', () => {
  const input = request({ questioning: 'on' });
  const plan = planDeliberation(input);
  const interview = transitionQuestioning(transitionQuestioning(createQuestioning(), { type: 'finish' }), { type: 'freeze' });
  const packet = candidateHandoff(plan, [], 1, brief, { interview });
  const attempts = [candidate(packet, { valid: undefined })];
  const recovered = planDeliberation(input, { plan, launches: attempts, phase: 'generation' });
  const finished = candidate(packet);
  assert.equal(executionReceipt(recovered, [finished, reviewer({ ...packet, assignment: undefined })], { interview }).tier, 'full');
  assert.throws(() => executionReceipt(recovered, [candidate({ ...packet, assignment: { ...assignment, reason: 'relabeled' } })], { interview }), /ledger/);
  assert.throws(() => executionReceipt(recovered, [candidate({ ...packet, dispatchContext: { facts: ['different'] } })], { interview }), /ledger/);
});

test('Mini and legacy recovery do not invent independent coverage or dispatch authority', () => {
  const mini = planDeliberation(request({ level: 'mini' }));
  assert.equal(executionReceipt(mini, []).totalLaunches, 0);
  assert.throws(() => candidateHandoff(mini, [], 1, brief), /unused/);
  const input = { level: 'full' }, plan = planDeliberation(input), attempts = [candidate(), reviewer()];
  const recovered = planDeliberation(input, { plan, launches: attempts, independentResultIds: ['c', 'r'] });
  assert.equal(recovered.tier, 'full');
  assert.ok(!executionReceipt(recovered, attempts).perspectives);
  assert.equal(dispatchEligibility(recovered, attempts, 'candidate').allowed, false);
});

test('ordinary Full prevents reuse of a pending or satisfied logical position', () => {
  const plan = planDeliberation(request({ candidates: 2 }));
  const packet = candidateHandoff(plan, [], 1, brief);
  for (const valid of [undefined, true]) {
    const attempts = [candidate(packet, { valid })];
    assert.throws(() => candidateHandoff(plan, attempts, 1, brief), /position/);
    assert.equal(candidateHandoff(plan, attempts, 2, brief).position, 2);
  }
});

test('binding uses current recorded contexts, never a stale or unbound first arrival', () => {
  const input = request({ questioning: 'on', candidates: 2 });
  const plan = planDeliberation(input);
  let interview = createQuestioning({}, {}, [{ key: 'hours', text: 'Hours?', impact: 'Feasibility' }]);
  interview = transitionQuestioning(transitionQuestioning(interview, { type: 'finish' }), { type: 'freeze' });
  const old = candidate(candidateHandoff(plan, [], 1, { facts: ['old'] }, { interview }));
  interview = transitionQuestioning(interview, { type: 'correct', id: 'q-1', answer: 'current' });
  const current = candidate(candidateHandoff(plan, [old], 2, brief, { interview }), { id: 'new' });
  assert.equal(dispatchEligibility(plan, [old, current], 'reviewer', undefined, { interview, currentBrief: brief }).allowed, true);
  assert.equal(executionReceipt(plan, [old, current, reviewer({ dispatchContext: brief, briefRevision: interview.revision })], { interview }).tier, 'full');
  const ordinary = planDeliberation(request({ candidates: 2 }));
  const mixed = [candidate(), candidate({ dispatchContext: brief }, { id: 'bound' }), reviewer({ dispatchContext: { facts: ['different'] } })];
  assert.equal(executionReceipt(ordinary, mixed).tier, 'mini');
  assert.equal(dispatchEligibility(ordinary, [candidate({ dispatchContext: brief })], 'reviewer', undefined, { currentBrief: { facts: ['changed'] } }).allowed, false);
});

test('missing interview revisions never masquerade as a valid frozen brief or revive review', () => {
  const plan = planDeliberation(request({ questioning: 'on' }));
  for (const frozenRevision of [undefined, null, -1, 0.5, '0']) {
    const interview = { phase: 'generation', revision: frozenRevision, frozenRevision };
    assert.throws(() => candidateHandoff(plan, [], 1, brief, { interview }), /frozen brief/);
    assert.equal(executionReceipt(plan, [candidate(), reviewer()], { interview }).tier, 'mini');
  }
  const ordinary = planDeliberation(request());
  assert.throws(() => candidateHandoff({ ...ordinary, phase: 'review-started' }, [], 1, brief), /Review has started/);
});

test('coverage accounts for linked domains and actual jobs on previously unassigned positions', () => {
  const plan = planDeliberation(request({ candidates: 2, perspectives: { include: ['Accessibility'], assignments: [assignment] } }));
  const first = candidate(candidateHandoff(plan, [], 1, brief));
  const secondJob = { ...assignment, position: 2, concern: 'Second' };
  const second = candidate(candidateHandoff(plan, [first], 2, brief, { assignment: secondJob }), { id: 'second' });
  const receipt = executionReceipt(plan, [first, second, reviewer({ dispatchContext: brief })], { coverage: [evidence, { ...evidence, attemptId: 'second', concern: 'Second' }] });
  assert.deepEqual(receipt.perspectives.unaddressed, []);
  assert.equal(receipt.perspectives.records.find(x => x.position === 2).status, 'supported');
  const changed = { ...assignment, concern: 'Corrected' };
  const failed = candidate(candidateHandoff(plan, [], 1, brief, { assignment: changed }), { valid: false });
  const failedReceipt = executionReceipt(plan, [failed]);
  assert.equal(failedReceipt.perspectives.records.find(x => x.concern === 'Comprehension').status, 'assigned');
  assert.equal(failedReceipt.perspectives.records.find(x => x.concern === 'Corrected').status, 'attempted');
});

test('perspective data never changes tiers, questioning allocation, exploration or frozen Super settings', () => {
  const capabilities = { inference: { provider: 'synthetic', inherited: { model: 'one', effort: 'high' },
    models: [{ id: 'one', provider: 'synthetic', efforts: ['high'] }] } };
  for (const level of ['direct', 'mini', 'full', 'super']) {
    const extra = level === 'super' ? { capabilities, inference: { defaults: { model: 'one', effort: 'high' } } } : {};
    const input = { level, ...extra, candidates: 3, reviewers: 2, maxWorkers: 4, agentQuestions: true,
      exploration: 'on', signals: { missingUserInformation: true } };
    const baseline = planDeliberation(input);
    const withPerspectives = planDeliberation({ ...input, perspectives: { assignments: [assignment] } });
    const { perspectives, ...unchanged } = withPerspectives;
    assert.deepEqual(unchanged, baseline);
    if (level === 'super') {
      assert.equal(withPerspectives.inference.defaults.model, 'one');
      assert.throws(() => { withPerspectives.inference.defaults.model = 'two'; }, TypeError);
    }
  }
});

test('excluded or unisolated artifacts cannot select the binding of a retained valid panel', () => {
  const input = request({ candidates: 2, maxWorkers: 4 });
  const plan = planDeliberation(input);
  const excluded = candidate({ dispatchContext: { facts: ['withdrawn context'] } }, { id: 'excluded' });
  const good = candidate(candidateHandoff(plan, [], 2, brief), { id: 'current' });
  const review = reviewer({ dispatchContext: brief });
  const attempts = [excluded, good, review];
  assert.equal(executionReceipt(plan, [{ ...excluded, isolated: false }, good, review]).tier, 'full');
  const recovered = planDeliberation(input, { plan, launches: attempts, phase: 'closed', independentResultIds: ['current', 'r'] });
  assert.equal(recovered.tier, 'full');
  assert.equal(executionReceipt(recovered, attempts).valid.candidates, 1);
});
