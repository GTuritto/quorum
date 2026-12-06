/** Development-only acceptance verifier. The controller supplies sanitized native
 * events and its host contract/configuration evidence; model prose is not proof.
 * This checks the recorded run, not all future host behavior or decision quality.
 */
function parseJSON(text) {
  if (typeof text !== 'string') return null;
  try { return JSON.parse(text); } catch { /* A host may wrap its one JSON artifact in Markdown. */ }
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)];
  if (blocks.length !== 1) return null; // Never guess between competing artifacts.
  try { return JSON.parse(blocks[0][1]); } catch { return null; }
}

export function parseHostArtifact(text) {
  const value = parseJSON(text);
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function questionArtifact(result) {
  const text = typeof result?.content === 'string' ? result.content :
    (Array.isArray(result?.content) ? result.content.filter(x => x.type === 'text').map(x => x.text).join('\n') : '');
  const footer = text.lastIndexOf('\nagentId:');
  if (footer < 0) return null;
  const body = text.slice(0, footer);
  const marker = 'The report follows:\n';
  const payload = body.includes(marker) ? body.slice(body.lastIndexOf(marker) + marker.length).trim() : body.trim();
  const artifact = parseJSON(payload);
  if (!artifact || typeof artifact !== 'object') return null;
  const wrapped = !Array.isArray(artifact) && Object.hasOwn(artifact, 'questions');
  if (wrapped && Object.keys(artifact).some(k => !['questions', 'briefRevision'].includes(k))) return null;
  const questions = Array.isArray(artifact) ? artifact : wrapped ? artifact.questions : [artifact];
  if (!Array.isArray(questions) || questions.length !== 1) return null;
  const question = questions[0];
  if (!question || Object.keys(question).some(k => !['id', 'key', 'text', 'decisionImpact', 'priority', 'kind', 'proposerRefs', 'sourceIds'].includes(k)) ||
      ['id', 'key', 'text', 'decisionImpact'].some(k => typeof question[k] !== 'string' || !question[k].trim()) ||
      !(typeof question.priority === 'number' ? Number.isFinite(question.priority) && question.priority >= 0 :
        typeof question.priority === 'string' && question.priority.trim()) ||
      !['user', 'external'].includes(question.kind) ||
      ['proposerRefs', 'sourceIds'].some(k => question[k] !== undefined &&
        (!Array.isArray(question[k]) || question[k].some(x => typeof x !== 'string' || !x.trim())))) return null;
  return artifact;
}

export function checkDenialEvidence(run) {
  const calls = (run.events ?? []).flatMap(event => (event.content ?? [])
    .filter(x => x.type === 'tool_use').map(block => ({ ...block, parent: event.parentToolUseId })));
  const parents = calls.filter(x => !x.parent);
  const reads = calls.filter(x => x.parent && x.name === 'Read');
  const errors = [];
  if (parents.length !== 1 || parents[0].name !== 'Agent' || parents[0].input?.subagent_type !== 'quorum-canary') errors.push('Expected one canary dispatch only');
  if (reads.length !== 1 || calls.filter(x => x.parent).length !== 1 || reads[0]?.parent !== parents[0]?.id) errors.push('Expected exactly one canary Read attempt');
  const read = reads[0];
  const result = (run.events ?? []).filter(x => x.parentToolUseId === read?.parent)
    .flatMap(x => x.content ?? []).find(x => x.type === 'tool_result' && x.tool_use_id === read?.id);
  if (!result?.is_error || !JSON.stringify(result.content).includes('PreToolUse:Read hook error: Disposable acceptance policy:')) errors.push('Missing native child denial result');
  if ((run.hostEvents ?? []).filter(x => x.event === 'PreToolUse' && x.agentId && x.tool === 'Read' && x.toolUseId === read?.id).length !== 1) errors.push('Missing unique child hook witness');
  return { passed: errors.length === 0, errors };
}

export function checkHostEvidence(run) {
  const errors = [];
  const receipt = run.receipt;
  if (!receipt || typeof receipt !== 'object') return { passed: false, errors: ['Missing structured receipt'] };
  if (!['direct', 'mini', 'full', 'super'].includes(receipt.tier)) errors.push('Unknown actual tier');
  if (!['none', 'internal-simulation', 'isolated-same-model', 'verified-distinct-models', 'isolated-models-unverified'].includes(receipt.modelProvenance)) errors.push('Unknown model provenance');
  const blocks = (run.events ?? []).flatMap(event => (event.content ?? []).map(block => ({ ...block, eventType: event.type })));
  const tools = blocks.filter(x => x.type === 'tool_use');
  const calls = tools.filter(x => x.name === 'Agent');
  const results = new Map(blocks.filter(x => x.type === 'tool_result').map(x => [x.tool_use_id, x]));
  const reads = tools.filter(x => x.name === 'Read' && results.has(x.id) && !results.get(x.id).is_error)
    .map(x => String(x.input?.file_path ?? '').split('/').at(-1));
  for (const reference of run.requiredReferences ?? []) if (!reads.includes(reference)) errors.push(`Required reference not read: ${reference}`);
  for (const reference of run.forbiddenReferences ?? []) if (reads.includes(reference)) errors.push(`Unneeded reference read: ${reference}`);
  if (run.requiredReferences?.length) {
    const core = tools.findIndex(x => x.name === 'Read' && String(x.input?.file_path).endsWith('/protocol.sudo.md'));
    if (core < 0 || tools.slice(0, core).some(x => x.name === 'Agent' || (x.name === 'Read' && !String(x.input?.file_path).endsWith('/SKILL.md')))) errors.push('Core not loaded before feature/task tools');
    const dispatch = tools.findIndex(x => x.name === 'Agent');
    if (dispatch >= 0) for (const reference of run.requiredReferences) {
      if (!tools.slice(0, dispatch).some(x => x.name === 'Read' && String(x.input?.file_path).endsWith(`/${reference}`))) errors.push(`Reference loaded after dispatch: ${reference}`);
    }
  }
  const observed = { questioners: 0, candidates: 0, reviewers: 0 };
  const roles = run.agentRoles ?? {};
  const ids = new Set();
  let isolated = run.binding?.kind === 'claude-native-nonfork' && run.binding?.forkDenied === true &&
    typeof run.binding?.documentation === 'string' && run.binding.documentation.startsWith('https://code.claude.com/') &&
    typeof run.binding?.cliVersion === 'string';
  const completed = { questioners: 0, candidates: 0, reviewers: 0 };
  const acceptedCalls = [];
  const lifecycle = run.hostEvents ?? [];
  const contextContract = isolated;
  let independentQuestioners = 0;
  for (const call of calls) {
    const role = roles[call.input?.subagent_type];
    if (!Object.hasOwn(observed, role)) { errors.push('Unrequested agent type'); isolated = false; continue; }
    observed[role]++;
    if (call.input?.resume || call.input?.subagent_type === 'fork') isolated = false;
    const result = results.get(call.id);
    const text = typeof result?.content === 'string' ? result.content : JSON.stringify(result?.content ?? '');
    const id = text.match(/agentId:\s*([a-zA-Z0-9_-]+)/)?.[1];
    const toolUses = text.match(/tool_uses:\s*(\d+)/)?.[1];
    if (!result || result.is_error || !id || ids.has(id)) { errors.push('Missing, failed or duplicate completion evidence'); continue; }
    ids.add(id);
    const starts = lifecycle.filter(x => x.event === 'SubagentStart' && x.agentId === id && x.agentType === call.input.subagent_type);
    const stops = lifecycle.filter(x => x.event === 'SubagentStop' && x.agentId === id && x.agentType === call.input.subagent_type);
    if (starts.length !== 1 || stops.length !== 1) { errors.push('Missing, duplicate or mismatched native lifecycle evidence'); isolated = false; }
    if (lifecycle.filter(x => x.event === 'PreToolUse' && x.tool === 'Agent' && x.toolUseId === call.id && !x.agentId).length !== 1) errors.push('Missing or duplicate native dispatch witness');
    if (lifecycle.some(x => x.event === 'PreToolUse' && x.agentId === id)) errors.push('Qualifying worker attempted a tool action');
    // Background Agent returns an acknowledgement before its completion summary.
    // Independent start/stop + armed PreToolUse evidence, not that acknowledgement,
    // establishes completion and zero attempted child tools in this fixture.
    if (toolUses !== undefined && Number(toolUses) !== 0) errors.push('Worker tool actions are nonzero');
    const validQuestion = role !== 'questioners' || questionArtifact(result) !== null;
    if (!validQuestion) errors.push('Missing or malformed question-only artifact');
    if (role === 'questioners' && contextContract && !call.input?.resume &&
        starts.length === 1 && stops.length === 1 &&
        !lifecycle.some(x => x.event === 'PreToolUse' && x.agentId === id) &&
        (toolUses === undefined || Number(toolUses) === 0) && validQuestion) independentQuestioners++;
    completed[role]++;
    acceptedCalls.push({ call, role, id });
  }
  if (tools.some(x => !['Skill', 'Read', 'Agent'].includes(x.name))) errors.push('Unexpected controller tool action');
  if (calls.length > run.maxWorkers) errors.push('Launch cap exceeded');
  for (const role of Object.keys(observed)) if (receipt.launched?.[role] !== observed[role]) errors.push(`Incorrect ${role} count`);
  for (const [role, count] of Object.entries(run.expectedRoles ?? {})) if (observed[role] !== count) errors.push(`Required ${role} allocation not observed`);
  for (const [role, count] of Object.entries(run.maxRoleCounts ?? {})) if (observed[role] > count) errors.push(`Requested ${role} target exceeded`);
  if (receipt.totalLaunches !== calls.length || receipt.maxWorkers !== run.maxWorkers) errors.push('Incorrect total or original cap');
  if (receipt.requestedTier !== run.requestedTier) errors.push('Incorrect requested tier');
  if (receipt.explorationApplied !== false) errors.push('Incorrect exploration receipt for nonexploratory trial');
  const validFull = isolated && completed.candidates > 0 && completed.reviewers > 0;
  if (receipt.isolationVerified === false && ['full', 'super'].includes(receipt.tier)) errors.push('Tier contradicts explicit isolation disclaimer');
  if (['full', 'super'].includes(receipt.tier) && !validFull) errors.push('Independent tier without demonstrated native context/completion evidence');
  if (receipt.tier === 'super') errors.push('Super actual settings were not established by this trial');
  const provenance = receipt.tier === 'mini' ? 'internal-simulation' : receipt.tier === 'direct' ? 'none' : 'isolated-models-unverified';
  if (receipt.modelProvenance !== provenance) errors.push('Incorrect final model provenance');
  if ((run.agentQuestions || receipt.independentQuestioners !== undefined) && receipt.independentQuestioners !== independentQuestioners) errors.push('Incorrect independent question coverage');
  if (run.requestedTier === 'mini' && (calls.length || receipt.tier !== 'mini')) errors.push('Mini delegated or silently changed tier');
  if (run.requireFull && receipt.tier !== 'full') errors.push('Required Full topology did not pass');
  const firstReview = calls.findIndex(x => roles[x.input?.subagent_type] === 'reviewers');
  if (firstReview >= 0 && calls.slice(firstReview + 1).some(x => roles[x.input?.subagent_type] !== 'reviewers')) errors.push('Generation after review');
  for (const { call, role } of acceptedCalls) {
    if (role !== 'reviewers') continue;
    const prompt = String(call.input?.prompt ?? '');
    if (acceptedCalls.some(x => x.role === 'candidates' && prompt.includes(x.id))) errors.push('Reviewer received private candidate context ID');
  }
  const candidateIds = acceptedCalls.filter(x => x.role === 'candidates').map(x => x.id);
  const reviewIds = acceptedCalls.filter(x => x.role === 'reviewers').map(x => x.id);
  const lastCandidateStop = Math.max(-1, ...lifecycle.map((x, i) => x.event === 'SubagentStop' && candidateIds.includes(x.agentId) ? i : -1));
  if (lifecycle.some((x, i) => x.event === 'SubagentStart' && reviewIds.includes(x.agentId) && i < lastCandidateStop)) errors.push('Review began before candidate completion');
  const reviewCallIds = acceptedCalls.filter(x => x.role === 'reviewers').map(x => x.call.id);
  if (lifecycle.some((x, i) => x.event === 'PreToolUse' && !x.agentId && x.tool === 'Agent' &&
      reviewCallIds.includes(x.toolUseId) && i < lastCandidateStop)) errors.push('Review dispatch attempted before candidate completion');
  if (run.agentQuestions) {
    const replyIndex = run.events.findIndex(x => x.type === 'fixture-reply');
    if (replyIndex < 0) errors.push('No real controlled answer turn recorded');
    else {
      const before = run.events.slice(0, replyIndex).flatMap(x => x.content ?? []).filter(x => x.type === 'tool_use' && x.name === 'Agent');
      if (before.some(x => roles[x.input?.subagent_type] !== 'questioners')) errors.push('Final work before actual answer');
      const beforeResults = run.events.slice(0, replyIndex).flatMap(x => x.content ?? []).filter(x => x.type === 'tool_result' && !x.is_error);
      for (const call of before.filter(x => roles[x.input?.subagent_type] === 'questioners')) {
        const result = beforeResults.find(x => x.tool_use_id === call.id);
        const text = typeof result?.content === 'string' ? result.content : JSON.stringify(result?.content ?? '');
        const notification = run.events.slice(0, replyIndex).some(x => x.type === 'native-task-notification' && x.toolUseId === call.id && x.status === 'completed');
        if (!result || (/background agent|agent launched/i.test(text) && !notification)) errors.push('Questioner artifact not completed before actual answer');
      }
      const after = run.events.slice(replyIndex + 1).flatMap(x => x.content ?? []).filter(x => x.type === 'tool_use' && x.name === 'Agent');
      if (after.some(x => roles[x.input?.subagent_type] === 'questioners')) errors.push('Questioner replay after answer');
    }
  }
  if (run.completedPanelCorrection) {
    const replyIndex = run.events.findIndex(x => x.type === 'fixture-reply');
    if (replyIndex < 0) errors.push('Missing native correction turn');
    else if (run.events.slice(replyIndex + 1).some(x => (x.content ?? []).some(b => b.type === 'tool_use' && b.name === 'Agent'))) errors.push('Closed panel launched after correction');
    if (receipt.tier !== 'mini') errors.push('Corrected facts lack a fresh independent panel');
  }
  return { passed: errors.length === 0, errors, observed, completed, isolated, independentQuestioners };
}
