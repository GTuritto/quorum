# Quorum user guide

[Back to overview](../README.md)

## Quick start

Requires **Node.js 18 or later** and a supported assistant.

Install for Codex or Claude Code from your terminal:

```sh
npx quorum-skill --targets codex
# Or, for Claude Code:
npx quorum-skill --targets claude
```

For a coding decision, start a new session in your assistant, provide an
implementation plan and its relevant requirements, and ask:

```text
Use Quorum to review this implementation plan before I start coding.
Check it against the requirements and repository context. Identify unsupported
assumptions, compare alternatives where useful, and recommend what to change.
State any unresolved disagreements and what evidence would resolve them.
```

For a general question in a chat project, provide your goals and constraints:

```text
Use Quorum to compare these study plans against my available time and goals.
Challenge the assumptions, keep important disagreements visible, and tell me
what information would change the recommendation.
```

In Codex, you can also invoke the skill explicitly with `$quorum`.
Selecting it from the Codex picker prompts for Auto, Direct, Mini, Full, or Super
before reviewing the task. Auto chooses among Direct, Mini, and Full. A request
that already names a level proceeds without the chooser. If the task is missing,
provide it with your choice. Super may need a follow-up for model and effort
assignments.

Look for a recommendation with reasons, material dissent, uncertainty, and a
receipt stating which reasoning mode actually ran. Verify consequential findings
against relevant evidence and tests before acting on them.

[More usage examples](#use-quorum) · [Reasoning controls](#control-deliberation) ·
[Installation and updates](#install) · [How it works](#how-it-works)

### Example decision and verdict

After installation, start a new assistant session and provide the options and
constraints in the request:

```text
Use mini Quorum to choose a study plan for this week. I have two hours total.
Plan A needs eight hours of lessons and exercises. Plan B needs two hours to
complete one exercise on the same topic. My goal is to finish a practical
exercise this week. Identify assumptions and what would change your advice.
```

Illustrative result, not an observed host run or a required output template:

> Choose Plan B. It fits the two-hour limit and the goal of finishing an exercise.
> Plan A offers broader coverage but needs more time than you have this week.
> Whether B requires prior knowledge is unknown. If it does, or your time budget
> changes, reconsider the choice. First check B's prerequisites.
> Mode: Mini, simulated perspectives, zero delegated workers.

A recommendation is advice. Checking prerequisites is a proposed action; the
example does not establish that anyone completed the exercise. Actual answers
should preserve material dissent and unknowns when present. The host may ask a
decision-changing question; sufficiently specified tasks need no interview.

## When to use it

| Situation | Ask Quorum to… |
| --- | --- |
| An implementation plan is ready for review | Challenge assumptions and check the plan against requirements. |
| A code change has consequential tradeoffs | Review the change and identify concerns supported by the surrounding code. |
| Two approaches both look plausible | Compare them against your constraints and explain the recommendation. |
| A migration is difficult to reverse | Examine failure modes, rollout options, and unresolved risks. |
| A non-coding decision has competing options | Compare them against your goals and constraints, and keep material uncertainty visible. |

Routine lookups and straightforward edits stay direct. Use deliberation when
another perspective could change the decision.

## What it adds to a decision prompt

Quorum packages a repeatable process: candidate perspectives, challenge through
Analyst, Skeptic, and Pragmatist lenses, and a synthesis that preserves material
disagreement. You can choose the level of deliberation and bound worker usage.

- **Direct:** answer without optional deliberation or delegated workers.
- **Mini:** apply multiple perspectives in one context, with zero delegated workers.
- **Full:** use isolated candidates and independent review when the host supports
  delegation, then synthesize the findings. Fall back transparently when needed.
- **Super:** explicitly request per-agent model/effort assignments
  for a specific task, using Full's existing review process and worker budget.

Mini is not independent model agreement. Full can use workers running the same
model; distinct-model participation is claimed only when actually verified.
Quorum uses your host's capabilities and needs no separate council service.

Extra review can take more time and model usage. It does not guarantee a better
answer than a well-written review prompt. Check the execution receipt and judge
the result by verified findings, not the number of perspectives.

## Use Quorum

Ask your assistant to use the Quorum skill for a difficult decision. In Codex, you can invoke it explicitly with `$quorum`. Runtimes that expose skills as slash commands may also support `/quorum`.

Examples:

```text
$quorum Should we split this service now or keep the modular monolith?
```

```text
Use Quorum to review this migration plan and recommend the safest rollout.
```

Prefix a request with `Direct:` to bypass optional council deliberation while keeping safety, authorization, and uncertainty rules:

```text
Direct: Summarize the decision in three bullets.
```

Quorum activates automatically only when multiple perspectives are likely to improve the result. Simple lookups and low-stakes transformations stay direct.

### Explore creative alternatives

Ask Quorum to develop grounded options alongside unconventional possibilities:

```text
Use mini Quorum to explore unusual ways to reduce onboarding friction.
Use full Quorum with 1 candidate and 1 reviewer to explore alternatives
for our internal search tool. Keep all data on our existing infrastructure.
Use Quorum with exploration off to evaluate this fixed proposal.
```

Exploration defaults to `auto`: it activates for requests seeking ideas,
alternatives, brainstorming, or reframing. Set it `on` to request it explicitly
or `off` to disable it for the current request. These are assistant instructions,
not npm flags. Difficulty alone does not activate creative exploration.

Quorum develops options before evaluating them. It seeks a practical baseline
and materially different alternatives, labels assumptions and speculation,
and proposes a small experiment with an observable success or failure signal.
Promising unusual ideas can survive disagreement; originality does not establish
feasibility or truth. Ideas that require changing a hard constraint remain
conditional until you agree to that change.

Exploration uses the existing tier and worker budget. Mini uses zero workers;
full can generate several ideas per worker without expanding the panel. Direct
or a leading `Direct:` bypasses structured exploration. The execution receipt
reports whether exploration was applied, including any fallback. Controls reset
between unrelated requests; exploration does not enable memory or learning. Eligible final decisions may be
captured only when project memory was explicitly enabled.

### Control deliberation

Ask in natural language; these controls belong in your assistant request, not
in the npm install command:

```text
Use Quorum at mini level to compare these two approaches.
Use full Quorum with 3 candidates and 2 reviewers to assess this migration.
Use auto Quorum with a maximum of 4 workers total.
Use full Quorum with 1 candidate and 1 reviewer.
```

| Control | Behavior |
| --- | --- |
| `level: auto` | Direct for routine work, mini for creative exploration or bounded ambiguity, full for consequential uncertainty benefiting from independent investigation. |
| `level: direct` | No optional deliberation and no delegated workers. |
| `level: mini` | Analyst, Skeptic, and Pragmatist perspectives in one context; zero delegated workers. |
| `level: full` | Isolated candidates, anonymized independent review, and synthesis by the coordinator. |
| `level: super` | Explicit task-scoped Full deliberation with validated model/effort assignments; never auto-selected. |
| `inference` | Super-only defaults and per-agent model/effort overrides; omitted fields inherit. |
| `candidates`, `reviewers` | Positive integer worker targets for Full/Super runs; defaults are 3 and 1. |
| `maxWorkers` | Nonnegative integer cap on total launches, including failed workers and replacements; excludes the coordinator. |

Explicit levels override automatic routing, and leading `Direct:` overrides
all deliberation controls. Counts alone do not force a full run. Controls apply
to the current run only; invalid values require clarification before dispatch.
Direct and mini explain explicitly supplied counts that they do not use.

Full defaults to four workers, but **four is not a minimum**: one candidate
plus one fresh independent reviewer is valid, with less alternative generation.
The reviewer can apply all three lenses. Explicit counts without a cap set the
budget to their sum, with defaults filling missing counts. A cap limits rather
than enlarges a requested panel. When constrained, reserve reviewer slots first
while retaining at least one candidate, and report any count reductions.

Total worker budget differs from concurrency: a host may run fresh workers in
successive waves. Capability discovery uses host metadata; any accidental
test-worker invocation also consumes the worker budget. If the budget cannot
fund 1+1 or isolated workers are unavailable, full falls back to mini.
Insufficient time or reasoning budget can
force direct execution with disclosed uncertainty. User controls do not
override host restrictions or authorize extra actions.

Quorum reports what actually ran, for example:

```text
Quorum: requested full; full, 3 candidates + 1 reviewer, 4 workers;
isolated-same-model; synthesis: coordinator
```

Receipts include reductions, failed launches, and fallback reasons when present.
A failed full attempt followed by mini still reports the workers already spent.
Role names never establish distinct-model participation.

After reaching a decision, return to direct implementation. A compatible
decision in the current conversation can be reused; changed evidence, goals,
constraints, or assumptions require reassessment. An explicit full request
starts a fresh run. For project decisions, Quorum also checks
bounded project history when project memory is on. See Project decision memory below.

### Interactive questioning

Introduced in 0.2.3. Questioning uses the existing modes and memory boundaries,
with no separate service or dependency.

For a meaningful decision, Quorum frames your objective, options, constraints,
evidence and unknowns neutrally. It preserves preferences you actually state,
and asks only when plausible answers could change an option, recommendation or
validity condition. A complete brief needs no interview. Missing external proof
remains an evidence gap, not a fact established by your answer.

| Request control | Meaning |
| --- | --- |
| `questioning: auto` | Default: ask only about material missing user information. |
| `questioning: on` | Explicitly examine decision-changing unknowns; no filler questions. |
| `questioning: off` | Skip optional interview; keep required input/permission handling. |
| `maxQuestions` | Nonnegative safe integer, default 3. Counts logical questions issued, including skipped ones, not proposed questions or duplicate callbacks. |
| `agentQuestions: true` | Explicit independent question discovery in Full/Super when reply support and the same launch allowance permit it. Default false. |

Ask naturally: “Use full Quorum with agent questions and at most two questions.”
These are request controls, not installer flags or persistent preferences.
Direct and Mini use only coordinator questions and zero workers. Leading
`Direct:` ignores optional questioning controls, including malformed unused
ones; explicit level=direct validates controls and can ask through the coordinator.
Routine answers and storage-only memory operations skip the interview.

Only one question is pending at a time. A tool returning a handle does not
mean you answered; Quorum waits for the actual reply. Say “skip” to retain that
unknown, or “finish questions” to stop the optional interview. You can correct
an earlier answer without spending another question. Corrections supersede old
values visibly; a user-reported fact is still distinguished from external proof.
Off, zero questions, skip and finish never supply missing authorization.

The worker tradeoff is explicit:

| Total launch cap, default targets | With agent questions | Without agent questions |
| --- | --- | --- |
| 4 | 1 questioner + 2 final candidates + 1 reviewer | 3 candidates + 1 reviewer |
| 3 | 1 questioner + 1 final candidate + 1 reviewer | 2 candidates + 1 reviewer |
| 2 | Coordinator questions + 1 candidate + 1 reviewer | 1 candidate + 1 reviewer |
| 0–1 | Existing Mini fallback, zero workers | Existing Mini fallback, zero workers |

Questioner failure consumes its launch; it is not retried automatically. The
remaining final panel keeps a fresh review slot reserved. A questioner proposes
questions only and never counts as a valid final candidate. Coordinator chat
turns are outside maxWorkers, but that is not a token, API-call or currency cap.
Separate model invocations cannot be hidden as coordinator work.

After the interview, all final candidates and the reviewer receive the same
frozen brief revision, effective answers, corrections and unresolved items.
They identify material answer uptake. A pre-answer conditional report is not
an actual post-answer reassessment. Corrections during generation invalidate
stale artifacts and replacements must fit the unspent allowance. No generation
restarts after review begins; a materially revised answer cannot inherit old
independent-review status. Closed or ambiguously recovered panels never replay.

Super optionally accepts `questioner-1` when agent questions were requested.
Its omitted settings inherit by the usual defaults/session rules; they are not
copied silently from a candidate override. Every allocated role needs completed,
verified matching actual settings to report Super. Missing proof yields the
truthful Full/Mini/Direct outcome and preserves spent launches.

No supported native or conversational reply boundary means optional questioning
is skipped with a disclosed gap, and no question worker is launched. Missing
required authorization still stops the affected action. Question state stays
in the current run by default. Existing explicit-save/opt-in capture rules
govern eligible final decisions; history withdrawal removes the withdrawn
content even from forwarded correction history and recovery summaries.

The receipt reports actual questioner/candidate/reviewer launches, the cap,
question count and stop reason, current/reviewed revision, and any reduced
coverage. See [0.2.3 acceptance](testing/0.2.3-smoke.md). Deterministic reference
tests do not establish that an AI host obeys every rule or improves decisions.

### Task-aware perspectives (0.2.4)

Ask for concrete task emphasis within the existing panel:

```text
Use Full Quorum to review this authentication migration. Include recovery and
authorization concerns. Exclude an Architect assignment. Keep maxWorkers 4.
```

Perspectives describe jobs, not additional workers or proven expertise. Domains
and frames stay open, including nonsoftware questions. Clear custom labels do not
require a catalog lookup. The coordinator combines overlapping concerns within
allocated slots, preserves your exclusions and reports gaps. Excluding a named
specialist does not remove material risk facts or necessary authorization checks.

All final candidates receive the same decision-critical facts and effective
answers; emphasis varies, required context does not. Mini keeps its three internal
lenses and zero workers. Full and Super retain anonymous fresh review and the
same original cap. A reduced candidate position is unused, never a new worker or
a remapped model profile. Models and effort remain separate Super controls.

A useful optional coverage summary distinguishes assignment, attempt, supported
artifact coverage, unused positions and exclusions. A title alone does not prove
completion. A proposed experiment can show a concern was examined without proving
effectiveness. Missing legacy coverage is not recorded; it never reopens a panel.
Corrections and withdrawn history remove dependent claims/reasons without refunding
launches or changing frozen settings. Historical reasons retain existing consent
and exact-record recheck requirements.

This increment leaves current generation defaults unchanged. The bounded [comparison and host checks](testing/0.2.4-smoke.md) pass on the
recorded Claude surface. Fixed presets and broader host acceptance remain separate.
It adds no planner, automatic model routing, persistent setting or command.

### Super: per-agent model and effort assignments

Use Super for a specific task that benefits from a deliberate inference allocation.
It keeps Full's independent generation, anonymous review and coordinator synthesis.
Auto never chooses it, and settings do not persist to unrelated requests. More
models or higher effort are not evidence of better results. The coordinator keeps
its current settings; candidate, reviewer and any allocated questioner workers
receive the task-scoped settings.

For example, where the host confirms these models and efforts are supported:

```text
Use Super Quorum for this migration-risk assessment with 3 candidates and
1 reviewer, at most 4 launches. Use Astra/high by default, candidate 1 on
Luna/low, candidate 2 on Sol/medium, and the remaining agents on Astra/high.
Stay with the current provider. Verify the actual settings in the receipt.
```

On Claude Code, the equivalent request can name supported Opus, Sonnet and Haiku
models and their supported efforts. These are examples, not a static availability
list or a claim that identically named effort levels are equivalent across hosts.
The host must resolve aliases to exact model IDs from current metadata.

An explicit normalized control example is:

```yaml
level: super
candidates: 3
reviewers: 1
maxWorkers: 4
inference:
  defaults:
    model: inherit
    effort: high
  agents:
    candidate-1:
      model: <exact-supported-model-id>
      effort: low
    reviewer-1:
      effort: high
```

Slots are `candidate-1` through the requested candidate count and `reviewer-1`
through the reviewer count. Slot fields override defaults; omitted fields and
`inherit` resolve to the coordinator's current model/effort. Inherited effort
must also be supported by a different selected model. At least one concrete
assignment is required. If you have not chosen profiles, provide an explicit
allocation brief so the host can propose supported settings for the task, or it
will ask a focused question. Assignment keys do not create additional workers.

Unsupported combinations, unknown model identities, conflicting host overrides,
or cross-provider selections stop dispatch for clarification. The same launch cap
covers failures and replacements; replacements keep the failed slot's profile.
If the cap reduces the panel, the receipt reports reductions and unused assignments.
Ordinary Full remains available without this extra configuration contract.

Codex binds supported `model` and `reasoning_effort` controls on fresh worker
contexts. Claude Code uses supported `model`/`effort` invocation controls or scoped
agent definitions; per-invocation effort is documented from v2.1.292. The installed
version, model restrictions and environment overrides must be checked. Claude's
extended-thinking on/off setting is inherited, not independently toggled by effort.
No global settings are changed. See the [Claude Code binding](../references/claude-code-adapter.md).

Each launch reports its slot, requested/resolved settings, actual observed
provider/model/effort, and verification status. Passing a setting or asking a worker
which model it uses is not proof. Unknown or substituted settings cannot produce
a successful Super receipt. Valid independently reviewed work can still be reported
as Full, with the mismatch disclosed; insufficient independent results fall back
to Mini/Direct. Every spent launch remains counted. Settings are not disclosed to
reviewers as author cues, and effort does not impose a hard token budget.

`Direct:` ignores all profiles. Profiles supplied with explicit Direct, Mini, Full,
or Auto require clarification rather than silently enabling Super. Memory-only
requests remain Direct; assignments are unused and no workers launch.

See [Super verification](testing/super-inference-smoke.md) for automated coverage
and fresh-host observations, including limits on verifying effective settings.

### Project decision memory

Project memory is **off by default**. Version 0.2.2 activates bounded automatic
selection of saved local decisions for eligible tasks when project memory is
on. Existing on settings enable selection as well as automatic capture. Fresh
evaluation, explicit Full or Super, storage-only operations, and routine
lookups skip automatic selection. Explicit historical reads still work while
project memory is off.

```text
Turn Quorum memory on for this project.
Turn Quorum memory off for this project.
Is Quorum memory on for this project?
Remember this decision for this project, with its assumptions and when to reconsider.
Show the saved decision about database storage.
Forget the saved database decision for this project.
Forget all Quorum memory for this project.
```

Project memory on also authorizes capture of meaningful final decisions and
material changes from future Quorum runs in this project. Off stops automatic
selection and capture while preserving records. Earlier turns are never
backfilled. Explicit save, retrieve, and forget still work while off and never
enable capture.
Forget preserves the setting, so future decisions may be captured again while on.
A request containing an explicit memory operation does not also auto-capture.
When the capture status or the capture itself reports off, Quorum withdraws
automatically selected support for the rest of that decision. It reassesses
current evidence before saving a recovery capsule or delivering the answer.

Selection uses one nonempty task query of up to 256 characters or an exact
project record ID. The helper returns up to five matches by default (limit
1–10) in storage order, plus coverage and a digest per record. The coordinator
checks relevant sources, material assumptions, uncertainty and reconsideration
triggers against current evidence. Compatible
records may support this decision. Changed constraints can reject a record.
Unavailable material evidence leaves it unresolved. A known conflict outside
the returned set can require fresh evaluation.

Immediately before relying on an automatically selected record, Quorum repeats
selection by exact record ID in the same project and checks the digest. A
withdrawal, change or failed check means rebuilding the answer from independently
supported current inputs. The receipt identifies the record, disposition,
evidence, coverage, last check and any fallback. It describes that observed
instant. Past chat and saved records retain their historical status. Records never
grant authorization.
See the [0.2.2 smoke procedure](testing/0.2.2-smoke.md) for observed host coverage
and outstanding checks.

The skill decides whether a final outcome qualifies, preserving uncertainty and
unresolved dissent. The helper checks the stored setting again under its write
lock. It suppresses an exact repeat of the immediately preceding full record
payload; changes to assumptions, uncertainty, sources, or conditions are retained.
This is conservative exact matching, not semantic deduplication: paraphrases and
repeats separated by other decisions may produce new records. Explicit saves
always append. A missing or invalid setting never authorizes automatic capture.

Records stay under the selected project's `.quorum/memory/`; the persistent
setting lives in `.quorum/config.json`. Both are excluded from Git by managed
ignore files. Git projects require Git to reject already-tracked memory/config.
Settings use an owner/schema/project-bound envelope; foreign or malformed config
is refused, while explicit save/read/forget remains available independently.
Forget removes the selected records without deleting unrelated files or settings.
It does not erase chat history, Git history, external copies, or backups made by
other tools. Do not save secrets or private reasoning.

The installed skill includes a dependency-free helper for Node.js 18+:

```sh
node /path/to/installed/quorum/references/memory.mjs --help
node /path/to/installed/quorum/references/memory.mjs on --project-root /absolute/project
node /path/to/installed/quorum/references/memory.mjs status --project-root /absolute/project
node /path/to/installed/quorum/references/memory.mjs off --project-root /absolute/project
node /path/to/installed/quorum/references/memory.mjs save --project-root /absolute/project < record.json
node /path/to/installed/quorum/references/memory.mjs read --project-root /absolute/project --query database
node /path/to/installed/quorum/references/memory.mjs select --project-root /absolute/project --query database --limit 5
node /path/to/installed/quorum/references/memory.mjs forget --project-root /absolute/project --id SAVED_UUID
# Only when you intend to forget every Quorum record in that project:
node /path/to/installed/quorum/references/memory.mjs forget --project-root /absolute/project --all
```

The skill uses `capture --project-root ABS < record.json` for eligible automatic
saves. It reports `saved: false` with `reason: off` or `reason: duplicate` when
skipped; successful saves return an ID. `status` reads only the setting and
creates nothing. Settings and record mutations share an exclusive lock; a busy
operation must be retried, never reported as successful.

`record.json` contains only these fields:

```json
{
  "decision": "Keep the database local",
  "assumptions": ["A single writer is sufficient"],
  "uncertainty": ["Future concurrency is unknown"],
  "sources": [],
  "reconsideration": [{"text": "Multiple writers become necessary", "basis": "confirmed"}]
}
```

Conditions use `confirmed`, `inferred`, or `unknown` to preserve their basis.
Empty arrays are valid when evidence or conditions are unknown. Saves return a
stable ID; corrections require a new explicit save. Read accepts exactly one
`--id` or `--query`, plus optional `--limit` (1–20, default 5), and reports omitted
matches. Whole records are returned within a 64 KiB content budget. Stores are
limited to 200 records and 1 MiB; each record is at most 32 KiB.

Malformed/foreign stores, unsafe links, tracked content, and active write locks
are refused. A failed operation is reported instead of falling back to manual
file edits. A lock left by an interrupted process is not automatically removed;
verify the owning process has stopped before recovering it. Incomplete temporary
writes also block further mutations until recovered; cleanup errors report the
affected path and may mean the preceding operation changed data.

### Global memory (introduced in 0.2.0)

Global memory is a separate local store, off by default. Enabling it does not
move or expose any project records. To share a decision, select its exact
project record and authorize that one transfer. If project automatic capture
is off, explicitly permit this one share; the setting stays off. In the
destination project, request a preview and then admit that exact snapshot.
Global access remains explicit and exact-ID based. A read returns historical,
unvalidated context. If you ask Quorum to apply an admitted global record, it
checks current evidence and repeats the exact authorized read to recheck
admission before relying on the record. Quorum skips automatic global
discovery, retrieval, and reuse.

```text
Turn on Quorum global memory.
Share the saved decision with ID <project-record-ID> from this project globally.
Preview global decision <global-ID> for this destination project.
Admit that previewed global decision for this project.
Show the admitted global decision <global-ID> as historical context.
Revoke this project's admission of global decision <global-ID>.
Forget global decision <global-ID>.
```

Global forget removes the selected Quorum-managed snapshot and all admissions
but leaves its source project record. Project forget removes the project record
but leaves an explicitly shared global snapshot; ask for the linked global IDs
when deciding whether to forget those too. A copied or renamed project does not
silently inherit an admission. The helper stops on ambiguous identity, foreign
storage, or lock failures. This local deletion does not erase chat history,
exports, or other tools' copies.

## How it works

- [`SKILL.md`](../SKILL.md) defines activation, routing, safety, and output behavior.
- [`references/protocol.sudo.md`](../references/protocol.sudo.md) is the mandatory shared core.
- [`references/deliberation.sudo.md`](../references/deliberation.sudo.md) loads for Mini/Full/Super.
- [`references/questioning.sudo.md`](../references/questioning.sudo.md) loads before eligible optional interview work; ordinary Direct and storage-only work skip it.
- [`references/full.sudo.md`](../references/full.sudo.md) loads before Full/Super capability discovery and dispatch.
- [`references/super.sudo.md`](../references/super.sudo.md) loads only for explicit Super, with its Claude Code binding when applicable.
- [`references/memory.sudo.md`](../references/memory.sudo.md) loads before explicit memory operations, eligible project selection, or automatic capture.
- [`references/codex-adapter.md`](../references/codex-adapter.md) maps the protocol to Codex capabilities.
- [`installer/`](../installer/) contains the dependency-free installation engine and terminal selector.

Ordinary Direct requests load the entry, shared core, and the Codex adapter when
applicable. A meaningful Direct decision can still trigger the memory module for
bounded selection before routing and an opt-in capture check after synthesis. Memory-only requests do not
load deliberation. Missing references stop the affected feature with disclosure.
The model's familiarity with SudoLang is not a substitute for Quorum's current rules.
Already-loaded current references are reused within the context; compaction or a
revision change requires reloading required content that is no longer available.
Loaded text remains in context even if a later request uses fewer features.

Mini runs can simulate several perspectives inside one model context. For full runs, a host with agent delegation can dispatch isolated candidate agents. When supported, those agents can use different models, reasoning levels, and responsibilities. Each candidate receives only the problem, necessary context, a cognitive frame, and an output schema. Candidates are anonymized before review. The final response presents the synthesis, material dissent, and uncertainty without exposing hidden chain of thought.

## Requirements

- Node.js 18 or later
- A terminal for interactive target or custom-path input, or explicit target
  options for non-interactive installation

The installer has no third-party package dependencies.

The terminal banner uses one vibrant blue or teal color per letter on terminals
with 256-color or true-color support. Set `NO_COLOR=1` to disable it. Redirected
output, `TERM=dumb`, and limited-color terminals retain the plain ASCII logo.

## Install

Run Quorum directly from npm:

```sh
npx quorum-skill
```

Pin the exact release when reproducibility matters:

```sh
npx quorum-skill@0.2.4
```

`npx` may ask before downloading an uncached package. Put `-y` before the
package name to suppress that npm prompt:

```sh
npx -y quorum-skill@0.2.4 --all --dry-run
```

This does not suppress Quorum's replacement confirmation. Pass Quorum's
`--yes` option separately only when you intend to replace differing content.

### Manual archive installation

Download the tarball from npm into an empty working directory:

```sh
npm pack quorum-skill@0.2.4
```

On macOS or Linux:

```sh
tar -xzf quorum-skill-0.2.4.tgz &&
cd package &&
./install.sh
```

On Windows PowerShell with `tar` available, run each command after the previous
one succeeds:

```powershell
tar -xzf quorum-skill-0.2.4.tgz
Set-Location .\package
.\install.ps1
```

The tarball includes the installer and skill payload. Version-tag publishing
does not automatically create a GitHub release or attach ZIP/checksum assets.
The publishing workflow retains its build archives temporarily as Actions
artifacts; `npm run dist` also builds archives from a source checkout.
Use npm for the published package.

On a first installation without target flags, Quorum detects supported tools
and installs for all detected targets. It requires target-specific evidence.
For example, the VS Code target requires the Copilot CLI or an installed
`github.copilot-chat` extension. VS Code alone does not qualify.

If Quorum finds no supported tool, an interactive terminal asks for a parent
skills directory and appends `quorum`. A non-interactive run exits with guidance
to use `--skills-dir`, `--targets`, or `--all`.

A normal no-target run opens the selector when it finds an existing managed
Quorum installation:

```text
Select one or more targets:

> [ ] All

  [ ] Codex
  [ ] Claude Code
  [ ] Antigravity
  [ ] VS Code
  [ ] Cursor
```

Use Up/Down to move, Space or a primary mouse click to toggle, Enter to confirm, and Escape or `Ctrl+C` to cancel. Selecting `All` selects every tool. If any individual tool is cleared, `All` is cleared too.

### Non-interactive examples

Install for every supported assistant at user scope:

```sh
npx quorum-skill --all --yes
```

Install only Codex, Claude Code, and Cursor:

```sh
npx quorum-skill --targets codex,claude,cursor
```

Preview a project-local installation without writing:

```sh
npx quorum-skill --targets codex,cursor --scope project --dry-run
```

Install into an explicit project:

```sh
npx quorum-skill --all --project-root /path/to/project --yes
```

`--targets`, `--all`, automatic detection, and `--skills-dir` skip the selector.

### Options

| Option | Purpose |
| --- | --- |
| `--targets LIST` | Select a comma-separated subset of targets. |
| `--all` | Select every supported target. |
| `--scope user\|project` | Install user-wide, the default, or into a project. |
| `--project-root PATH` | Set the project destination and imply project scope. |
| `--skills-dir PATH` | Use an explicit parent skills directory and append `quorum`. |
| `--update` | Apply the running package to eligible existing installations. |
| `--upgrade` | Exact alias for `--update`. |
| `--uninstall` | Permanently remove recognized Quorum installations. |
| `--version` | Print the running package version without scanning destinations. |
| `--dry-run` | Show planned actions without writing files. |
| `--yes` | Confirm eligible replacement or permanent removal. |
| `--help` | Show command help. |

### Installation paths

| Target | User-wide | Project-local |
| --- | --- | --- |
| Codex | `~/.agents/skills/quorum` | `.agents/skills/quorum` |
| Claude Code | `~/.claude/skills/quorum` | `.claude/skills/quorum` |
| Antigravity | `~/.gemini/config/skills/quorum` | `.agents/skills/quorum` |
| VS Code | `~/.copilot/skills/quorum` | `.github/skills/quorum` |
| Cursor | `~/.cursor/skills/quorum` | `.cursor/skills/quorum` |

When targets share a project destination, Quorum writes one copy and reports every consumer.

### Version and updates

Show the version supplied by the running package:

```sh
npx quorum-skill --version
```

Update every managed installation that Quorum finds:

```sh
npx quorum-skill --update
```

`--upgrade` is an exact alias. The installer performs no network request and
does not choose a release. npm selects the package first, so this command
applies version 0.2.4 explicitly after publication:

```sh
npx quorum-skill@0.2.4 --update
```

An explicit update target stays absent when it is not installed:

```sh
npx quorum-skill --update --targets codex
```

To update a custom installation, pass the same parent directory used to
install it:

```sh
npx quorum-skill --update --skills-dir /path/to/skills
```

### Permanent uninstall

Preview removal first:

```sh
npx quorum-skill --uninstall --all --dry-run
```

Remove recognized installations permanently:

```sh
npx quorum-skill --uninstall --all --yes
```

Without targets, `--uninstall` removes the recognized current and legacy
installations it discovers. User-scope Codex removal also includes a recognized
legacy copy at `${CODEX_HOME:-~/.codex}/skills/quorum`. Project-scope removal
never reaches into that user path. `--skills-dir` removes only its exact
`quorum` child.

Uninstall creates no backup. It preserves parent directories, sibling skills,
and timestamped update backups. It refuses foreign content and a directory
that contains the current working directory. For a recognized symbolic link,
it removes only the link and preserves its target.

## Update safety

- Missing destinations install during normal installation. Explicit update
  targets remain missing.
- Current identical installations are skipped.
- Older, modified, or unknown-version Quorum installations require confirmation
  unless `--yes` is present.
- Newer installations are never downgraded.
- Foreign files and directories and user-managed symbolic links are never
  replaced.
- Eligible replacements move the existing installation to a timestamped backup
  under a sibling `<skills-directory>.quorum-backups` directory, then stage the
  new payload and place it atomically. Backups stay outside skill discovery.
- Update also relocates recognized backups left inside the skills directory by
  older installers, including when the active installation is already current.
  Foreign folders and symbolic links are left untouched.
- A legacy Codex copy under `${CODEX_HOME:-~/.codex}/skills/quorum` remains
  read-only during install and update.
- Every destination is checked again before mutation. A changed destination is
  refused.

Use `--dry-run` before a broad or automated installation.

## Why Quorum Exists

Quorum started almost by accident. I installed a local LLM Council implementation to understand how it worked and was impressed by the underlying pattern: let several models attempt the same problem independently, review and challenge their answers, then synthesize the strongest result.

I wanted that pattern inside the tools where I do most of my development work, Codex and Claude Code. My first idea was to put an MCP server around the local council so coding agents could delegate difficult problems to it. Before building that, I remembered a SudoLang prompt I had written years earlier. It approached one problem from several perspectives, let those perspectives challenge one another, and consolidated their conclusions. I began testing how much of the council pattern a prompt could reproduce.

The results were surprisingly useful. I iterated on the prompt in Codex against real engineering problems. Early versions performed structured deliberation inside one model context, but agent delegation changed the experiment. When the host supports it, Quorum can dispatch separate agents to investigate independently instead of only simulating several roles. Those agents can have different responsibilities and, where the host permits, different model and reasoning configurations. One might develop the strongest case for a solution while another searches for flaws, unsupported assumptions, or inconsistencies before their findings are reviewed and synthesized.

That became especially valuable inside coding tools, where agents can inspect the codebase, compare an implementation with its ticket or requirements, and reason with the surrounding project context. Code review, implementation validation, architecture analysis, and difficult debugging emerged as practical uses.

Eventually, keeping this as “that prompt I use” stopped making sense. I wanted a portable approach that could move between repositories and work in both Codex and Claude Code, so I turned it into a skill and named it Quorum. It uses the agent capabilities already available in the host and requires no separate council service.

Quorum is not an implementation of, or replacement for, LLM Council. It grew from the same core idea: difficult decisions often benefit from independent attempts, disagreement, criticism, and synthesis instead of relying on the first plausible reasoning path.

## Development

```sh
npm test
```

The suite covers target paths, conservative tool detection, CLI routing,
selector state, split terminal escape sequences, mouse clicks, version policy,
safe replacement, permanent uninstall, partial failure, packed execution,
payload contents, and version agreement.

It also checks a development-only deliberation reference policy and consistency
of the shipped prompt contracts. Those deterministic tests do not prove that
every assistant follows the protocol. See the
[verification notes](testing/0.1.65-smoke.md)
for host smoke scenarios and recorded limitations.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution steps and [SECURITY.md](../SECURITY.md) for private vulnerability reporting.

## License

Quorum is available under the [MIT License](../LICENSE).
