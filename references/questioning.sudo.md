# Quorum Interactive Questioning

Loaded only at QuestioningGate. This extends core briefing/Authority, not a new
tier, stored interview engine, automatic evidence collector or extra allowance.

```sudo
Quorum.Questioning {
  controls { questioning=auto|on|off; maxQuestions=3; agentQuestions=false }
  Question { id; key; text; decisionImpact; priority; kind=user|external; proposerRefs=[]; sourceIds=[] }
  Answer { questionId; value; source=userReportedFact|userPreference|externallySupported|assumption; revision; sourceIds=[] }
  State { currentBrief; revision; frozenRevision?; questions=[]; corrections=[]; pendingQuestionId?; issued=0; phase=interview; stopReason?; ledger }
  select {
    host judges semantic equivalence and materiality; stable key for the same decision-changing unknown
    merge same-key proposals and preserve private origin refs; do not merge distinct unknowns because wording resembles
    every question names how plausible answers change an option, constraint, recommendation or validity condition
    prioritize consequence/discriminating value, stable arrival order on ties; omit supplied answers, filler and unnecessary sensitive data
    external evidence unavailable => identify gap + attainable next observation if known; never convert a user assertion to verified external evidence
  }
  collect(resolved,plan,ledger) {
    coordinator owns current-run answer sheet; no automatic save or memory-setting change
    determine native interaction or supported conversational reply boundary before spending a questioner launch
    unavailable => no questioner; disclose skipped optional interview + unknowns; Authority still stops affected unauthorized action
    agentQuestions + Full/Super + eligible unknown + cap reserves one final candidate and planned reviews:
      launch at most one isolated questioner under Full accounting; question list only, no evaluation, tools, mutations, peers or recursive skills
      first delegated dispatch freezes selected tier, original controls, profiles and total cap
      failure consumes its launch; no automatic questioner retry; continue via coordinator within remaining final-panel budget
    otherwise use coordinator questions; disclose unmet explicit independent-question request; Direct/Mini never delegate
    default cap4: coordinator + 3 candidates + 1 reviewer; explicit agentQuestions: 1 questioner + 2 candidates + 1 reviewer
    cap3: 1 questioner + 1 candidate + 1 reviewer; cap2: coordinator + 1 candidate + 1 reviewer; cap<2: existing Mini fallback
    question count != worker count; coordinator turns excluded from launch cap but never claimed free tokens/cost
    while optional interview open {
      no native question pending => select next material user question; issue exactly one; increment issued once for its stable ID
      pending handle alone, missing reply or empty callback => await actual matching reply; never advance generation
      reply IDs must match pending; duplicate same-ID callback is idempotent; stale callback after skip/finish is ignored
      answer => attribute facts/preferences/provenance, update common sheet, clear pending
      skip => unresolved, clear pending; do not repeat equivalent question without a material premise change
      user correction/volunteered fact => supersede prior value visibly, no extra optional question charge
      correcting a different answer never clears or closes an outstanding question; its actual reply still must be received
      finish|off|maxQuestions reached|external evidence gap => close interview; retain unresolved items and stop reason
      required permission/input questions remain Authority work, not disabled by optional off/zero/skip/finish
    }
    don't invent missing answers, permissions, experiments, evidence, completion or a preferred option
    on reentry retain pending ID, issued count, original ledger and phase; no reissue/replay
    return current sheet only after the actual reply boundary closes; supported provisional recommendation may retain explicit uncertainty
  }
  freezeCurrent(state) {
    no pending question; interview closed => freeze revision of decision, constraints, evidence, effective answers, correction markers and unresolved unknowns
    coordinator retains attributed revision history; worker packets/capsules project only effective values plus revision/supersession markers, never superseded answer text
    same complete decision-critical facts to every final candidate and reviewer; omit proposer identity clues from anonymous review
    candidates identify material answer uptake; fresh evaluation is not a claim that a question-only worker reassessed an earlier opinion
    candidate artifact + anonymous review packet + review result each carry the frozen brief revision
    stale worker arrival never becomes current because it finished later
  }
  correctionAndWithdrawal {
    material correction before review => invalidate affected artifacts (conservatively all when dependencies unclear), freeze new revision
    regenerate only if remaining original allowance can fund final generation plus fresh review; otherwise disclose reduced tier and spent launches
    no generation once any review dispatch starts, even if it fails; correction during/after review invalidates its applicability
    revised coordinator conclusion cannot inherit old independent-review status; no closed-panel replay
    distinguish ordinary correction history from memory withdrawal: withdraw effective facts, old excerpts, dependent outputs and restored capsule content
    retain necessary scope/ID/revision + invalidation markers, never withdrawn claim text; disclose already shared material without promising erasure
    track each answer/correction's own scope-qualified source dependencies, not just why its question was proposed; withdrawal scrubs every dependent answer revision, event and restored capsule
    existing exact-record checks, consent, no-global-discovery and ordered save/forget rules remain binding
  }
  recovery {
    explicit preflight/generation/review-started/closed evidence, not ledger length alone
    pending or spent proposer with no review is in-flight; retain attempts, frozen route/controls and reserved final review
    legacy reliable synthesis/delivery evidence => closed; ambiguous phase => preserve spend, no replay, disclose inability to resume safely
    capsule holds concise current brief, sheet summary, pending ID, issued count, unresolved items, stage and ledger under existing persistence authorization
  }
  output {
    concise supported decision, material unknowns/dissent, reconsideration condition and concrete next action when useful
    report questioning mode, issued/maxQuestions, stop reason, current/reviewed revision, actual independent question coverage
    receipt counts questioner separately from final candidates/reviewers; total includes failures and all roles
    independent question coverage = completed valid questioners with established context isolation, not allocated/requested questioners or model identities; if proof missing report zero verified independent questioners
    question-only artifact cannot establish Full; no model/effort/quality claim from a role label or requested settings
  }
}
```
