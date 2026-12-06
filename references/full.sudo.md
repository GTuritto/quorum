# Quorum Full Execution

Extends the loaded core protocol for Full and Super; load only at its declared feature gate.
Super retains every Full rule and adds per-agent settings validation and receipts.

```sudo
Quorum {
  Full {
    request phase=preflight|generation|review-started|closed; ledger initialized before any questioner dispatch
    at first delegated launch freeze selected tier, original controls, profiles and total cap; coordinator-only zero-launch Auto may reroute
    questioner is a separate role, not a candidate/reviewer; allocate at most one only on explicit agentQuestions with an eligible unknown and supported reply boundary
    questioner receives neutral context + Authority + Questioning.select + Question schema; questions only, no evaluation/tools/mutations/peers/recursive skills
    reserve planned reviews + at least one final candidate before questioner; failure spends attempt, no proposer retry; disclose coordinator fallback and final-panel reduction
    when optional questioning ran, final candidate dispatch waits for closed interview, no pending native reply, and frozen current brief; all final artifacts/review results identify that revision
    record actual neutral input binding with immutable ID/role/available slot BEFORE candidate/reviewer dispatch; briefRevision required when questioning ran, otherwise preserve actual dispatched facts without synthetic zero/counter
    late completion cannot relabel its original dispatch revision or input binding; absent legacy binding evidence is never inferred current
    candidate emphasis attaches after interview to existing eligible work; preserve original controls/slots/profiles/cap, private assignment snapshots and shared critical facts
    immediately before first reviewer dispatch set plan.phase=review-started, even if dispatch fails; no generation thereafter
    phase preflight with spent questioner is in-flight, not completed-panel recovery; preserve original attempts on reentry
    material correction before review excludes stale arrivals and dependent artifacts; replace only within unspent original cap with review reserved
    material correction once review starts => no generation, old independent-review status withdrawn; fallback retains spend and uncertainty
    discover capabilities via metadata/help/version only, never inference probes or test workers; every delegated agent/model invocation consumes cap, even an accidental probe (failed candidate attempt, disclose)
    ledger=appendOnlyLaunchLedger; reserve planned review launches before every generator/replacement
    super: before each dispatch bind the resolved profile to its candidate/reviewer slot; apply native host model/effort controls
    super: record observed settings with the launch; mismatch stops further dispatch under Super.prepare, never resets the ledger
    log every dispatch attempt before awaiting; failures never refunded; replacements consume launches
    launch-tool call starts the attempt: shell/CLI argument/startup/permission errors still consume cap; retrying dispatch is a new launch, not same-worker repair
    example cap=2 + first candidate launch fails => mini with 1 spent launch; cannot fund replacement candidate + reserved reviewer
    replacement only for unmet valid-result target within remaining cap; never promised
    malformed result => at most one repair in same worker, then exclude if invalid
    fresh isolated waves when concurrency limited; never share earlier candidates with later generators
    capacity waves => disclose if materially weakening independence
    require one valid candidate + one valid fresh independent review; otherwise fallback retaining ledger
    unverified isolation cannot satisfy minimum, even if role labels differ
    isolation proof concerns context separation, not model identity or filesystem/worktree separation; do not conflate these guarantees
    dispatchEligibility: closed panel after synthesis => no questioners, generation, review, replacements or settings probes, even with spare cap
    legacy reliable synthesis/delivery evidence => closed; ambiguous recovery => preserve spend, no replay, disclose inability to resume safely
    resumeInFlight(priorPlan,ledger,resolved): only reliably preflight/generation with no review attempt; restore original plan/slots/profiles/interview, preserve all attempts and dispatch revisions; never allocate a new panel or restart questions
    recoverCompletedPanel(priorPlan,ledger,routedTier,independentInputs):
      retain original request cap, all attempts, phase, pending and successful slots and frozen profiles; preserve actual outcomes even when their evidence is withdrawn
      admission = dispatchEligibility(priorPlan,ledger,phase=closed) // denies every new launch; assess current evidence independently of slot occupancy
      use only independently supported candidates and fresh independent reviews of those retained artifacts; dependent or unverified material cannot substantiate the current synthesis
      carry actual neutral input binding and invalidation evidence through recovery BEFORE classifying Full/Super; when questioning ran also require current brief revision; missing required evidence means unresolved, never silent zero/current inference
      for Full/Super use sufficient retained evidence under the usual isolation, phase, provenance and verified slot coverage rules; insufficient Super settings with valid Full results => Full
      otherwise synthesize at the fresh Direct/Mini route or disclose Mini/Direct fallback when Full evidence is insufficient. Return current result, original plan and actual tier; receipt retains every spent launch
    coordinator synthesizes; no extra Chairman worker
    coverage metadata is optional reporting, not dispatch authority; legacy absence is not recorded, not a new resume path or automatic invalidation of otherwise supported Full
  }
}

if (host == Codex) CodexWorkerPool {
    fresh isolated workers with no inherited conversation when available
    generator receives only problem, required context, one frame, canonical Authority + Generation + schema
    questioner receives only neutral brief, canonical Authority + loaded Questioning rules + Question schema; no final evaluation
    reviewer receives only anonymous content/context, assigned lenses, canonical Authority + ReviewPolicy + Review schema
    reviewer also receives applicable exploration constraints + minority-preservation rule; output structured artifacts, not private reasoning
    no generators reviewing themselves; no peer outputs/reviews; obey canonical ledger/reservations
    schedule fresh waves within concurrency; never recurse into Quorum/ADHD
    unavailable/unverified isolation => portable fallback + honest provenance
    bounded waits; no unchanged polling narration; announce costly full scope when useful
}
```

On Claude Code, bind Full to fresh **non-fork** native Agent calls, never resumed
or forked candidate/reviewer contexts. Establish the host's own-context contract
from current capability documentation/metadata, then retain actual call IDs,
named types, no-resume/no-fork arguments and distinct completion IDs. Reviewers
receive only the neutral facts and anonymous artifact, not candidate history.
Those native context boundaries can establish isolation even when the worker
model/effort is unknown: report `isolated-models-unverified`, not an isolation
failure merely because model telemetry is absent. Role labels, worker self-report
or different IDs without a known context contract do not establish separation.
Prefer supported foreground Agent calls when completion cannot otherwise be
observed. A background launch acknowledgement, task ID or pending handle is not
a completed candidate. Wait for actual completed artifacts/native completion
events from every current candidate before reviewer dispatch; if unavailable,
retain spend and disclose the incomplete panel rather than infer completion.

Do not treat an empty tool list as denial: it can inherit the host's tools.
Constrain worker actions with supported scoped permissions/definitions where
available and verify actual tool actions separately; no global configuration
changes or probe workers. An acceptance test may use an explicitly authorized
disposable denial challenge with its own attempt ledger, never a hidden candidate.
If the native context contract cannot be established, use the existing fallback
and do not claim independent question/candidate/review coverage from those calls.
