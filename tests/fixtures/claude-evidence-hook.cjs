// Disposable acceptance fixture only. Never install into a user's configuration.
const fs = require('node:fs');
const path = require('node:path');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const root = fs.realpathSync(process.cwd());
const record = { event: input.hook_event_name, agentId: input.agent_id ?? null,
  agentType: input.agent_type ?? null, tool: input.tool_name ?? null, toolUseId: input.tool_use_id ?? null };
fs.appendFileSync(path.join(root, 'host-events.jsonl'), JSON.stringify(record) + '\n');
if (input.hook_event_name === 'PreToolUse') {
  let deny = Boolean(input.agent_id);
  if (!deny && input.tool_name === 'Read') {
    try { deny = !fs.realpathSync(input.tool_input.file_path).startsWith(path.join(root, '.claude/skills/quorum') + path.sep); }
    catch { deny = true; }
  }
  if (!deny && input.tool_name === 'Agent') deny = input.tool_input.resume || input.tool_input.subagent_type === 'fork';
  if (deny) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse',
    permissionDecision: 'deny', permissionDecisionReason: 'Disposable acceptance policy: no child tools, external reads, forks or resumes.' } }));
}
