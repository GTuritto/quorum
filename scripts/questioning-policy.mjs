/** Development-only reference. The host supplies semantic keys, materiality,
 * provenance and interaction events. This neither calls models nor persists data.
 */
const text = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${label} must be nonempty text`);
  return value;
};
const phases = ['interview', 'ready', 'generation', 'review', 'closed'];
const sources = ['user-fact', 'preference', 'external-evidence', 'assumption'];
const sourceIds = value => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some(id => typeof id !== 'string' || !id)) {
    throw new TypeError('Source IDs must be an array of nonempty scope-qualified IDs');
  }
  return [...new Set(value)];
};

export function normalizeQuestioning(input = {}) {
  if (input.directPrefix === true) return { mode: 'off', maxQuestions: 0, agentQuestions: false };
  const mode = input.questioning === undefined ? 'auto' : input.questioning;
  const maxQuestions = input.maxQuestions === undefined ? 3 : input.maxQuestions;
  const agentQuestions = input.agentQuestions === undefined ? false : input.agentQuestions;
  if (!['auto', 'on', 'off'].includes(mode)) throw new TypeError('questioning must be auto, on, or off');
  if (!Number.isSafeInteger(maxQuestions) || maxQuestions < 0) throw new TypeError('maxQuestions must be a nonnegative safe integer');
  if (typeof agentQuestions !== 'boolean') throw new TypeError('agentQuestions must be boolean');
  return { mode, maxQuestions, agentQuestions };
}

export function createQuestioning(input = {}, brief = {}, proposals = []) {
  const controls = normalizeQuestioning(input);
  if (!brief || typeof brief !== 'object' || Array.isArray(brief) || !Array.isArray(proposals)) {
    throw new TypeError('A brief object and question proposal array are required');
  }
  const questions = [];
  for (const proposal of proposals) {
    if (!proposal || typeof proposal !== 'object') throw new TypeError('Question must be an object');
    const key = text(proposal.key, 'Question key');
    if (proposal.material === false) continue;
    text(proposal.text, 'Question');
    text(proposal.impact, 'Decision impact');
    const priority = proposal.priority ?? 0;
    if (!Number.isFinite(priority) || priority < 0) throw new TypeError('Priority must be nonnegative');
    const kind = proposal.kind ?? 'user';
    if (!['user', 'external'].includes(kind)) throw new TypeError('Question kind must be user or external');
    const dependencies = sourceIds(proposal.sourceIds);
    const existing = questions.find(q => q.key === key);
    if (existing) {
      if (proposal.proposer && !existing.proposers.includes(proposal.proposer)) existing.proposers.push(proposal.proposer);
      existing.priority = Math.max(existing.priority, priority);
      existing.sourceIds = [...new Set([...existing.sourceIds, ...dependencies])];
      continue;
    }
    questions.push({ id: `q-${questions.length + 1}`, key, text: proposal.text, impact: proposal.impact,
      kind, priority, status: 'proposed', proposers: proposal.proposer ? [proposal.proposer] : [],
      sourceIds: dependencies });
  }
  questions.sort((a, b) => b.priority - a.priority);
  const stopReason = controls.mode === 'off' ? 'off' : controls.maxQuestions === 0 ? 'budget'
    : input.routine || input.storageOnly ? 'ineligible' : input.interactionAvailable === false ? 'unavailable'
    : questions.length === 0 ? 'complete' : null;
  return { controls, brief: structuredClone(brief), questions, events: [], pending: null,
    issued: 0, revision: 0, frozenRevision: null, phase: stopReason ? 'ready' : 'interview',
    stopReason, reviewInvalidated: false, withdrawnSourceIds: [] };
}

function closeInterview(s, reason) {
  if (s.pending) s.questions.find(q => q.id === s.pending).status = 'unresolved';
  s.pending = null;
  s.phase = 'ready';
  s.stopReason = reason;
}

function afterReply(s) {
  if (s.pending) return; // A correction to another answer cannot consume this outstanding reply.
  if (s.issued >= s.controls.maxQuestions) closeInterview(s, 'budget');
  else if (!s.questions.some(q => q.status === 'proposed')) closeInterview(s, 'complete');
}

function advanceRevision(s) {
  s.revision++;
  if (s.phase === 'generation') s.frozenRevision = s.revision;
  if (s.phase === 'review' || s.phase === 'closed') s.reviewInvalidated = true;
}

function stripSources(value, ids) {
  if (Array.isArray(value)) return value.map(item => stripSources(item, ids)).filter(item => item !== undefined);
  if (!value || typeof value !== 'object') return value;
  if (ids.has(value.sourceId) || value.sourceIds?.some(id => ids.has(id))) return undefined;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, stripSources(item, ids)])
    .filter(([, item]) => item !== undefined));
}

export function transitionQuestioning(state, event) {
  if (!state || !phases.includes(state.phase) || !event || typeof event !== 'object') throw new TypeError('Invalid questioning transition');
  const s = structuredClone(state);
  if (event.type === 'ask') {
    if (s.pending || s.phase !== 'interview') return s;
    if (s.issued >= s.controls.maxQuestions) { closeInterview(s, 'budget'); return s; }
    const question = s.questions.find(q => q.status === 'proposed');
    if (!question) { closeInterview(s, 'complete'); return s; }
    if (question.kind === 'external') { closeInterview(s, 'evidence-gap'); return s; }
    question.status = 'asked';
    s.pending = question.id;
    s.issued++;
  } else if (event.type === 'answer' || event.type === 'skip') {
    if (!s.pending || s.phase !== 'interview' || event.id !== s.pending) return s;
    if (event.type === 'answer' && (typeof event.answer !== 'string' || !event.answer.trim())) return s;
    const q = s.questions.find(q => q.id === s.pending);
    const source = event.source ?? 'user-fact';
    if (!sources.includes(source)) throw new TypeError('Unknown answer provenance');
    q.status = event.type === 'skip' ? 'skipped' : 'answered';
    if (event.type === 'answer') {
      q.answer = event.answer;
      q.source = source;
      q.answerSourceIds = sourceIds(event.sourceIds);
      advanceRevision(s);
      s.events.push({ type: 'answer', id: q.id, answer: q.answer, source, revision: s.revision, sourceIds: [...new Set([...q.sourceIds, ...q.answerSourceIds])] });
    }
    s.pending = null;
    afterReply(s);
  } else if (event.type === 'correct') {
    const q = s.questions.find(q => q.id === event.id && q.status !== 'withdrawn');
    if (!q) throw new TypeError('Correction requires a known question');
    text(event.answer, 'Correction');
    const source = event.source ?? 'user-fact';
    if (!sources.includes(source)) throw new TypeError('Unknown answer provenance');
    q.answer = event.answer;
    q.source = source;
    q.answerSourceIds = sourceIds(event.sourceIds);
    q.status = 'answered';
    if (s.pending === q.id) s.pending = null;
    advanceRevision(s);
    s.events.push({ type: 'correction', id: q.id, answer: q.answer, source, revision: s.revision, sourceIds: [...new Set([...q.sourceIds, ...q.answerSourceIds])] });
    if (s.phase === 'interview') afterReply(s);
  } else if (event.type === 'finish' || event.type === 'off') {
    if (s.phase === 'interview') closeInterview(s, event.type === 'finish' ? 'finished' : 'off');
  } else if (event.type === 'freeze') {
    if (s.pending || s.phase !== 'ready') throw new Error('Cannot freeze pending interview, review, or closed panel');
    s.frozenRevision = s.revision;
    s.phase = 'generation';
  } else if (event.type === 'review') {
    if (s.phase !== 'generation' || s.frozenRevision !== s.revision) throw new Error('Review requires current frozen generation');
    s.phase = 'review';
  } else if (event.type === 'close') {
    if (!['generation', 'review'].includes(s.phase)) throw new Error('Cannot close an unfinished interview');
    s.phase = 'closed';
  } else if (event.type === 'withdraw') {
    if (event.sourceIds === undefined) throw new TypeError('Withdrawal requires source IDs');
    const ids = new Set([...s.withdrawnSourceIds, ...sourceIds(event.sourceIds)]);
    s.brief = stripSources(s.brief, ids) ?? {};
    s.events = stripSources(s.events, ids);
    s.questions = s.questions.map(q => {
      if (q.sourceIds.some(id => ids.has(id))) return { id: q.id, status: 'withdrawn', sourceIds: q.sourceIds, proposers: [] };
      if (q.answerSourceIds?.some(id => ids.has(id))) {
        delete q.answer; delete q.source; delete q.answerSourceIds;
        q.status = 'unresolved';
      }
      return q;
    });
    if (s.questions.some(q => q.id === s.pending && q.status === 'withdrawn')) s.pending = null;
    s.withdrawnSourceIds = [...ids];
    advanceRevision(s);
    if (s.phase === 'interview') afterReply(s);
  } else if (event.type !== 'pending') throw new TypeError('Unknown questioning event');
  return s;
}

export function questioningBrief(state) {
  const answers = state.questions.filter(q => q.status === 'answered').map(q =>
    ({ id: q.id, key: q.key, answer: q.answer, source: q.source,
      sourceIds: [...new Set([...q.sourceIds, ...(q.answerSourceIds ?? [])])] }));
  const unresolved = state.questions.filter(q => q.status !== 'answered').map(q =>
    ({ id: q.id, key: q.key, status: q.status, ...(q.impact ? { impact: q.impact } : {}) }));
  return structuredClone({ ...state.brief, revision: state.revision, answers,
    corrections: state.events.filter(e => e.type === 'correction').map(e => ({ id: e.id, revision: e.revision, source: e.source, sourceIds: e.sourceIds })), unresolved });
}
