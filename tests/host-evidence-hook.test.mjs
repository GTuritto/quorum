import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('./fixtures/claude-evidence-hook.cjs', import.meta.url));

test('disposable hook denies every child tool class and bounds parent reads and delegation', () => {
  const project = mkdtempSync(join(tmpdir(), 'quorum-hook-'));
  try {
    const skill = join(project, '.claude/skills/quorum');
    mkdirSync(skill, { recursive: true });
    const reference = join(skill, 'SKILL.md');
    const outside = join(project, 'synthetic.txt');
    writeFileSync(reference, 'synthetic reference');
    writeFileSync(outside, 'synthetic outside marker');
    symlinkSync(outside, join(skill, 'escape'));
    const denied = (tool, input = {}, agentId) => {
      const result = spawnSync(process.execPath, [hook], { cwd: project, encoding: 'utf8',
        input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input, agent_id: agentId }) });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput.permissionDecision === 'deny' : false;
    };
    for (const tool of ['Read', 'Write', 'Edit', 'Bash', 'Agent', 'Skill', 'WebFetch', 'mcp__synthetic__tool']) {
      assert.equal(denied(tool, { file_path: reference }, 'synthetic-child'), true, tool);
    }
    assert.equal(denied('Read', { file_path: reference }), false);
    for (const file of [outside, join(skill, 'escape'), join(skill, 'missing'), join(project, '.claude/skills/quorum-neighbor/file')]) {
      assert.equal(denied('Read', { file_path: file }), true, file);
    }
    assert.equal(denied('Agent', { subagent_type: 'quorum-candidate' }), false);
    assert.equal(denied('Agent', { subagent_type: 'fork' }), true);
    assert.equal(denied('Agent', { subagent_type: 'quorum-candidate', resume: 'synthetic-old' }), true);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
