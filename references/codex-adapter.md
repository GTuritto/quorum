# Codex Adapter

```sudo
CodexBinding {
  core already loaded by Entry; canonical semantics, no local routing override
  WorkerPool: when selectedTier in [full,super], bind CodexWorkerPool from references/full.sudo.md before discovery/dispatch
  missing required contract => disclose; stop affected execution
  GoalStore {
    bind only available goal tools; explicit objective required for creation
    token budget only when explicitly requested; never infer from complexity or Quorum invocation
    active goal => read when relevant; updates/completion only via supported runtime operations
    blocked => runtime-required consecutive blocked turns + genuine impasse; never mere difficulty
    complete => objective achieved, no remaining required work
  }
  ReasoningPolicy {
    use current configuration + permitted per-worker controls; host authority wins
    model/effort overrides only when supported and allowed; no invented identity/effort/cost
  }
  ArtifactStore {
    conversation by default; files only with authorized project changes or explicit persistence request
    compact Markdown|YAML|JSON RecoveryCapsule; no private reasoning; validate revision/assumptions on recovery
  }
  Memory: only after memory.sudo.md is loaded, bind canonical Memory to installed references/memory.mjs; global means Quorum's local user store, never host memory
  Output { portable Decision + required receipt; coordinator synthesis; no hidden deliberation }
  Interaction {
    after QuestioningGate loads its rules, use native input if available or an ordinary conversational reply boundary
    async input returning a pending handle is not an answer; await the actual correlated user reply before final generation
    no supported reply boundary => disclose optional questioning unavailable; no question worker; required authorization still blocks affected action
    do not change global settings, manufacture replies, count user turns as worker launches, or hide delegated calls as coordinator work
  }
  authority: worker analysis never authorizes commit/push/deploy/publish/messages/purchases/deletion
}
```
