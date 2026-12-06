import assert from 'node:assert/strict';
import test from 'node:test';
import * as policy from '../scripts/questioning-policy.mjs';

const questions = [
  { key: 'budget', text: 'Available hours?', impact: 'Changes feasible option', priority: 2 },
  { key: 'budget', text: 'What time budget?', impact: 'Changes feasible option', proposer: 'worker' },
  { key: 'audience', text: 'Who uses it?', impact: 'Changes required accessibility', priority: 1 },
  { key: 'filler', text: 'Favorite color?', material: false },
];
const create = (input = {}, brief = {}, qs = questions) => policy.createQuestioning(input, brief, qs);
const step = (s, event) => policy.transitionQuestioning(s, event);

test('optional controls reject malformed values but leading Direct ignores them', () => {
  for (const value of [-1, 0.1, null, '3', Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => policy.normalizeQuestioning({ maxQuestions: value }), /integer/);
  }
  assert.throws(() => policy.normalizeQuestioning({ questioning: 'maybe' }), /questioning/);
  assert.throws(() => policy.normalizeQuestioning({ agentQuestions: 1 }), /boolean/);
  assert.deepEqual(policy.normalizeQuestioning({ directPrefix: true, questioning: 'bad', maxQuestions: -1 }),
    { mode: 'off', maxQuestions: 0, agentQuestions: false });
});

test('keyed merging preserves stable priority and omits nonmaterial questions', () => {
  const s = create();
  assert.deepEqual(s.questions.map(q => q.key), ['budget', 'audience']);
  assert.deepEqual(s.questions[0].proposers, ['worker']);
  assert.equal(s.issued, 0);
  assert.equal(questions[0].id, undefined);
});

test('a pending native question cannot advance without a matching actual answer', () => {
  const initial = create();
  const asked = step(initial, { type: 'ask' });
  assert.equal(asked.pending, 'q-1');
  assert.equal(asked.issued, 1);
  assert.deepEqual(step(asked, { type: 'ask' }), asked);
  assert.deepEqual(step(asked, { type: 'answer', id: 'wrong', answer: '8' }), asked);
  assert.deepEqual(step(asked, { type: 'answer', id: 'q-1' }), asked);
  assert.throws(() => step(asked, { type: 'freeze' }), /pending|interview/);
  const answered = step(asked, { type: 'answer', id: 'q-1', answer: '8 hours', source: 'user-fact' });
  assert.equal(answered.pending, null);
  assert.equal(answered.revision, 1);
  assert.equal(initial.issued, 0);
  assert.deepEqual(step(answered, { type: 'answer', id: 'q-1', answer: '100 hours' }), answered);
});

test('skip, finish and exhaustion retain unknowns without extra questions or facts', () => {
  let s = create({ maxQuestions: 1 });
  s = step(s, { type: 'ask' });
  s = step(s, { type: 'skip', id: 'q-1' });
  assert.equal(s.stopReason, 'budget');
  assert.equal(s.issued, 1);
  assert.equal(policy.questioningBrief(s).answers.length, 0);
  assert.equal(policy.questioningBrief(s).unresolved.length, 2);
  s = create();
  s = step(step(s, { type: 'ask' }), { type: 'finish' });
  assert.equal(s.stopReason, 'finished');
  assert.equal(s.pending, null);
  assert.deepEqual(step(s, { type: 'answer', id: 'q-1', answer: 'late callback' }), s);
});

test('off, zero budget, routine/storage and missing interaction disable optional work', () => {
  for (const input of [{ questioning: 'off' }, { maxQuestions: 0 }, { routine: true },
    { storageOnly: true }, { interactionAvailable: false }]) {
    const s = create(input);
    assert.equal(s.phase, 'ready');
    assert.equal(step(s, { type: 'ask' }).issued, 0);
  }
  const complete = create({}, {}, []);
  assert.equal(complete.stopReason, 'complete');
});

test('external evidence gaps stop questions rather than fabricate user verification', () => {
  const s = step(create({}, {}, [{ key: 'proof', text: 'Vendor proof?', impact: 'Determines safety', kind: 'external' }]), { type: 'ask' });
  assert.equal(s.stopReason, 'evidence-gap');
  assert.equal(s.pending, null);
  assert.equal(s.issued, 0);
  assert.equal(policy.questioningBrief(s).unresolved[0].key, 'proof');
});

test('corrections supersede visibly and invalidate a frozen generation revision', () => {
  let s = step(step(create(), { type: 'ask' }), { type: 'answer', id: 'q-1', answer: '8 hours' });
  s = step(step(s, { type: 'finish' }), { type: 'freeze' });
  assert.equal(s.frozenRevision, 1);
  const changed = step(s, { type: 'correct', id: 'q-1', answer: '2 hours' });
  assert.equal(changed.revision, 2);
  assert.equal(changed.frozenRevision, 2);
  assert.equal(changed.phase, 'generation');
  assert.equal(policy.questioningBrief(changed).answers[0].answer, '2 hours');
  assert.equal(changed.events.filter(e => e.id === 'q-1').length, 2);
  assert.equal(policy.questioningBrief(s).answers[0].answer, '8 hours');
});

test('corrections during review or after closure cannot reopen independent generation', () => {
  let s = step(step(create(), { type: 'finish' }), { type: 'freeze' });
  s = step(s, { type: 'review' });
  s = step(s, { type: 'correct', id: 'q-1', answer: 'new user preference', source: 'preference' });
  assert.equal(s.phase, 'review');
  assert.equal(s.reviewInvalidated, true);
  assert.throws(() => step(s, { type: 'freeze' }), /review|closed/);
  s = step(s, { type: 'close' });
  s = step(s, { type: 'correct', id: 'q-1', answer: 'updated preference', source: 'preference' });
  assert.equal(s.phase, 'closed');
  assert.equal(s.reviewInvalidated, true);
});

test('withdrawal removes historical content from effective facts, events and restored state', () => {
  const secret = 'HISTORICAL-ONLY-PLAYBOOK';
  let s = create({}, { evidence: [{ text: secret, sourceId: 'old-record' }] },
    [{ key: 'history', text: secret, impact: 'Changes playbook', sourceIds: ['old-record'] }]);
  s = step(step(s, { type: 'ask' }), { type: 'answer', id: 'q-1', answer: secret });
  s = step(s, { type: 'withdraw', sourceIds: ['old-record'] });
  assert.ok(!JSON.stringify(s).includes(secret));
  assert.ok(!JSON.stringify(policy.questioningBrief(s)).includes(secret));
  assert.deepEqual(s.withdrawnSourceIds, ['old-record']);
});

test('malformed provenance is rejected and withdrawal markers cannot retain a historical label key', () => {
  for (const sourceIds of ['record', {}, [null]]) {
    assert.throws(() => create({}, {}, [{ key: 'x', text: 'X?', impact: 'Changes choice', sourceIds }]), /source/i);
  }
  let s = create({}, {}, [{ key: 'HISTORICAL-SECRET', text: 'History?', impact: 'Changes choice', sourceIds: ['record'] }]);
  s = step(s, { type: 'withdraw', sourceIds: ['record'] });
  assert.ok(!JSON.stringify(s).includes('HISTORICAL-SECRET'));
});

test('correcting Q1 while Q2 is pending preserves the real Q2 reply', () => {
  let s = create({ maxQuestions: 2 });
  s = step(step(s, { type: 'ask' }), { type: 'answer', id: 'q-1', answer: '8 hours' });
  s = step(s, { type: 'ask' });
  s = step(s, { type: 'correct', id: 'q-1', answer: '2 hours' });
  assert.equal(s.pending, 'q-2');
  assert.equal(s.phase, 'interview');
  s = step(s, { type: 'answer', id: 'q-2', answer: 'New students' });
  assert.equal(policy.questioningBrief(s).answers[1].answer, 'New students');
  assert.equal(s.stopReason, 'budget');
});

test('worker correction history contains markers rather than superseded answer values', () => {
  let s = step(step(create(), { type: 'ask' }), { type: 'answer', id: 'q-1', answer: 'EIGHT-OLD' });
  s = step(s, { type: 'correct', id: 'q-1', answer: 'TWO-SUPERSEDED' });
  s = step(s, { type: 'correct', id: 'q-1', answer: 'THREE-CURRENT' });
  const packet = policy.questioningBrief(s);
  assert.ok(!JSON.stringify(packet).includes('TWO-SUPERSEDED'));
  assert.ok(!JSON.stringify(packet).includes('EIGHT-OLD'));
  assert.equal(packet.answers[0].answer, 'THREE-CURRENT');
  assert.equal(packet.corrections.length, 2);
  assert.ok(s.events.some(e => e.answer === 'TWO-SUPERSEDED'));
});

test('answer and correction dependencies are withdrawn even when the question has no historical source', () => {
  for (const type of ['answer', 'correct']) {
    let s = step(create(), { type: 'ask' });
    if (type === 'correct') s = step(s, { type: 'answer', id: 'q-1', answer: 'Independent earlier fact' });
    s = step(s, { type, id: 'q-1', answer: 'WITHDRAWN-ANSWER', sourceIds: ['project:record'] });
    assert.deepEqual(policy.questioningBrief(s).answers[0].sourceIds, ['project:record']);
    s = step(s, { type: 'withdraw', sourceIds: ['project:record'] });
    assert.ok(!JSON.stringify(s).includes('WITHDRAWN-ANSWER'));
    assert.equal(policy.questioningBrief(s).answers.length, 0);
    assert.equal(policy.questioningBrief(s).unresolved[0].status, 'unresolved');
  }
});

test('withdrawing source-tagged rationale preserves independently supplied current risk facts', () => {
  // Generic brief projection, not an implementation of perspective assignment.
  const brief = {
    facts: [{ text: 'CURRENT: downloaded private notes cannot be retracted', sourceIds: [] }],
    rationale: [{ text: 'HISTORICAL-ONLY-REASON', sourceIds: ['project:record'] }],
  };
  const original = policy.createQuestioning({}, brief, []);
  const withdrawn = step(original, { type: 'withdraw', sourceIds: ['project:record'] });
  const packet = policy.questioningBrief(withdrawn);
  assert.ok(!JSON.stringify(withdrawn).includes('HISTORICAL-ONLY-REASON'));
  assert.ok(!JSON.stringify(packet).includes('HISTORICAL-ONLY-REASON'));
  assert.deepEqual(packet.facts, brief.facts);
  assert.deepEqual(packet.rationale, []);
  assert.equal(original.brief.rationale[0].text, 'HISTORICAL-ONLY-REASON');
});
