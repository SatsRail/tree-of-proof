# Roadmap

Phases follow the appendix's own §10 build order, smallest honest instance first.

## Phase 0 — Foundations (done)

Pure `@top/core`, no network:

- Domain-separated hashing + tag registry (`hash.ts`)
- Canonical LEB128/TLV encoding (`encoding.ts`)
- RFC 6962 Merkle tree: root, inclusion proof, verification (`merkle.ts`)
- RFC 6962 consistency proofs (`consistency.ts`)
- Context + Fingerprint (BIP340 Schnorr) (`context.ts`, `fingerprint.ts`)
- Collections: signed daily root (`collection.ts`)
- Four forces vector (`forces.ts`)
- End-to-end verify orchestrator (`verify.ts`)

All cross-checked by tests (`npm test`).

## Phase 1 — MVP slice (in progress) — appendix §10.1–3

Anchor **one real Merkle root** via OpenTimestamps and verify it **in the browser**.

- `@top/anchor-ots`: the anchoring port + OTS stamp/upgrade/verify + swappable
  block-header source.
- `apps/oracle`: CLI that observes a source (Reykjavík weather via Open-Meteo),
  builds & signs a daily Merkle root, OTS-stamps it, writes `datum` + `.ots` + a
  per-day index.
- `apps/verifier`: a static page — public key + date + observation →
  VERIFIED / REJECTED / ABSENT / PENDING. No server.

Result: one oracle, one key, one category, a daily root, a refereeless verifier.

## Phase 2 — Branch history — §2a, §2c, §7

- `branch.ts`: genesis inscription + chained signed roots (`R_pre_n`, `sig_n`
  rightmost, backward-chain verify).
- `summary.ts`: the `(root, block, value_spent, leaf_count)` summary leaf, chained
  with consistency proofs.
- `keylifecycle.ts`: rotation / revocation / succession / multisig leaves.
- `examples/oracle-b` (§10.4) and `examples/counter-commitment` (§10.5).

## Phase 3 — Navigation & liveness — §2b, §5, §4

- `metadata.ts`: self-description + parent index leaves.
- `heartbeat.ts`: SIGNED / ACTIVE_NO_COMMITMENT / ABSENT trichotomy.
- Four-force vector surfaced in the verifier UI.
- Nostr-shaped relay streaming of leaves with batch-anchored roots.
- Third-party / external summaries.

## Phase 4 — Hardening — §1, §2c, §8a

- Content-addressed availability mirrors.
- Multisig governance.
- Direct self-inscription (OP_RETURN or ordinal witness) as an alternate anchoring
  adapter, so a genuine per-root **fee** exists.
- §8a threat mitigations.
