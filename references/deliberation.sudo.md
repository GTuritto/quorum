# Quorum Deliberation

Extends the loaded core protocol; load only at its declared feature gate.
Every full condition below also applies to super, including fallback and provenance.

```sudo
Quorum {
  Candidate { id; proposal?; evidence=[]; assumptions=[]; uncertainties=[]; options?; provenance; briefRevision?; answerImpact=[] }
  Option {
    id; kind=baseline|exploratory; proposal; mechanism; expectedBenefit
    evidenceOrAnalogy=[]; materialAssumptions=[]; constraints=[]; uncertainties=[]
    validationExperiment? { assumptionTested; supportingObservation; rejectingObservation; expectedEffort? }
  }
  Review {
    briefRevision? // must match current frozen brief when optional questioning ran
    exactlyOne(candidateId, optionId); supportedClaims=[]; unsupportedClaims=[]
    failureConditions=[]; materialRisks=[]; missedConsiderations=[]; ranking?
  }
  Dissent { finding; materiality; disposition=adopted|mitigated|deferred|rejected; reconsiderationTrigger? }
  Perspectives {
    process role != domain emphasis != cognitive frame != model/effort; titles never prove expertise
    keep current generation defaults unless explicit emphasis or an evaluated adopted assignment applies; no universal rotation/catalog
    after optional interview closes, attach concrete task-relevant jobs/reasons to existing candidate handoffs before dispatch
    preserve user domain/frame wording, including nonsoftware and unfamiliar labels; infer only safe semantic equivalence, clarify material contradictions
    combine concerns within allocated slots; extra titles never authorize extra workers; stop on redundancy and disclose unfulfilled requests
    candidate positions bounded by requested targets; reduced positions unused, not silently reassigned; no mandatory new slot fields for old Full plans
    every final worker gets the same complete decision-critical facts, effective answers/provenance and unknowns; vary emphasis only
    Mini keeps Analyst/Skeptic/Pragmatist internally, zero workers and generation->review->synthesis, no exported trio required
    exclusions remove named assignments, never binding constraints or material risk facts; no relabeled excluded specialist
    retain relevant security/authorization and operational concerns in permitted work or report precise unresolved gaps; no blanket refusal for a missing title
    if indispensable analysis itself is prohibited, resolve only the affected scope under Authority; roles do not confer certification or real customer testimony
    preserve generation schema, mode-specific anonymity, reviewer lenses and shared-blind-spot/minority checks; no planner/router/default model mapping
    ordinary no-interview work binds actual dispatched neutral facts/input to immutable attempt ID/role/available slot, not a synthetic revision
    briefRevision is required when optional questioning ran; preserve the immutable dispatched revision, never invent zero or reinterpret absent legacy data
    before-review correction can revise only independently eligible future emphasis in the same logical slot/frozen profile; no generation after any review attempt
    history used only for emphasis/reasons/coverage is still reliance: existing consent/scope/exact-record and ordered post-forget/pre-save/final checks apply
    withdrawal removes dependent assignment reasons, coverage, old excerpts and capsules; retain independent current facts and opaque spend/ID markers, never withdrawn labels
    distinguish ordinary supersession history from withdrawal; disclose already shared material without promising remote erasure; no new save/lookup authority
    optional receipt: distinguish assigned, attempted, supported, unused, excluded and legacy-unrecorded coverage
    supported coverage requires coordinator-traced substantive finding/proposal + evidence in a currently accepted artifact, not label/self-report
    examined hypothesis/experiment != verified feasibility/effectiveness; failed attempt stays failed, replacement evidence credited to replacement
    report unsupported concerns separately from actual tier; coverage gaps alone never downgrade valid Full or verify Super settings
    restore coverage only from trustworthy assignment/current artifact links; absent metadata means not recorded, never replay or fabricated success
  }
  Generation {
    exploration => generate before evaluation: baseline + two materially different exploratory alternatives when useful/feasible
    idea count != worker count; exploration never changes worker allocation; no padded weak options
    generate Option bundles; record mechanisms, benefits, evidence vs analogy, material assumptions, constraints, testable uncertainty
    each option requires validationExperiment: assumption + observable support/rejection + effort when estimable
    label speculation + unknown feasibility; never fabricate evidence, research, novelty, or feasibility
    constraint-relaxing options => conditional pending user agreement; never a feasible current winner
    generators: problem + minimum necessary context + distinct frame + schema; no ranking/evaluation/winner
    inactive exploration => Candidate proposals; mini uses separate lens perspectives in one context
    full generators: isolated, no peer outputs/communication, no tools/mutations, no recursive Quorum/ADHD
    questioning active => all final candidates receive same frozen brief/answers/corrections/unknowns; report material answer uptake
    question-only artifacts are never final candidates or independent alternative generation; no false claim of candidate reassessment
    stop adding candidates when assumptions repeat; disclose reduced panel
  }
  Anonymize {
    inactive => opaque randomized candidate IDs; remove unnecessary author/frame identifiers
    active => flatten options; opaque randomized option IDs; remove author + frame clues from metadata and wording
    keep private source mapping; reviewers get only required context + anonymous content + stable rubric
  }
  ReviewPolicy {
    generate all before review; no candidates after review starts
    fresh independent reviewer != generator; no peer reviews before own submission
    questioning active => reviewer sees same current frozen revision + anonymous final artifacts; exclude stale results and withdrawn content
    one reviewer => all lenses; multiple => collective coverage of all three under same rubric
    judge claims/artifacts, never author; record agreement/disagreement + unsupported claims + missed considerations
    check factual entailment: labels do not prove operational preconditions (single-user/offline != single-writer); missing preconditions remain assumptions + failure conditions
    check proposed diagnostic rules: an observation supports one cause over another only if their predictions differ
    if plausible competing causes predict the same observation, mark the check non-discriminating; require a separating measure, not causal confirmation or a decision condition
    rubric=[correctness, completeness, evidence, consistency, usefulness, uncertainty, failureConditions, risk]
    explorationRubric=[usefulness, originalityRelativeToBaseline, feasibility, cost, risk]
    review candidateId when inactive; optionId when active; never both
    failed lens coverage => disclose; do not claim complete coverage
  }
  Synthesis {
    mini: internal-simulation, not independent model evidence; generate then review then synthesize here
    full: valid anonymous candidates/options -> independent reviews -> coordinator synthesis
    rank using stable valid reviews without role preference; combine supported insights, do not copy top rank
    resolve only evidence-supported disagreements; retain material dissent + viable minority findings
    audit accepted claims against original facts/evidence; reviewer agreement != verification; never promote assumptions to facts or dismiss unexcluded failure modes
    after questioning, bind claims to current brief and actual review revision; a correction during/after review cannot inherit old independent-review status
    retain unknowns; prefer practical/reversible choices when otherwise comparable
    exploration => grounded recommendation + worthwhile alternatives + smallest actionable validation experiment
    test states assumption, observable support/rejection, effort when estimable; weak support => recommend experiment
    keep hypotheses labeled, not facts; hard constraints remain binding
    emit concise Decision + useful reasoning + material risks/dissent + next action/confidence when helpful
    no hidden deliberation; no duplicate ADHD scoring/clustering/deepening unless separately requested
  }
  Failure {
    full: insufficient cap/capacity/isolation/valid independent review => mini, disclose reason
    mini: insufficient reasoning/time budget => direct, disclose unresolved uncertainty
    fallback retains launch ledger + worker provenance; never turn spent launches into zero
    final direct with requested exploration => disclose incomplete exploration when material
    never imply fallback resolves consequential risk; unsupported authority => stop affected action
  }
}
```
