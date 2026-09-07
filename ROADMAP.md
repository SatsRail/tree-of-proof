# Roadmap

Phases follow the archived sketch's §10 build order, smallest useful instance first. See [specification boundaries](docs/spec/README.md) before treating a book change as a protocol change.

## Verification prerequisite identified September 7, 2026

The [book-example audit](docs/reviews/2026-09-07-book-example.md) found that CLI/browser queries trust the published confirmation cache. Before claiming independent end-to-end verification, connect their read path to checked proof resolution, distinguish missing proof data and network failures, and state the Bitcoin-chain trust policy. Preserve the existing signed examples; format changes need their own version decision. The extraction does not implement this fix.

The checked-in receipts remain pending. The historical completion labels below refer to implemented components, not completed Bitcoin proofs or established institutional benefits.

## Phase 0 — Foundations (done)

Pure `@top/core`, no network:

- Domain-separated hashing + tag registry (`hash.ts`)
- Canonical LEB128/TLV encoding (`encoding.ts`)
- RFC 6962 Merkle tree: root, inclusion proof, verification (`merkle.ts`)
- RFC 6962 consistency proofs (`consistency.ts`)
- Context + Fingerprint (BIP340 Schnorr) (`context.ts`, `fingerprint.ts`)
- Four forces vector (`forces.ts`)

All cross-checked by tests (`npm test`).

## Phase 1 — MVP slice (done) — appendix §10.1–3

- `@top/anchor-ots`: the anchoring port + OTS stamp/upgrade/verify + swappable
  block-header source (+ a loudly-labeled mock provider for offline use).
- `apps/oracle`: CLI observing Reykjavík weather via Open-Meteo.
- `apps/verifier`: a static page — public key + date + observation →
  VERIFIED / REJECTED / ABSENT / PENDING. No server.

## Phase 2 — Branch history (core done) — §2a, §7

Done (see [ADR 0002](docs/adr/0002-branch-model.md)):

- `branch.ts`: genesis (anchored at init) + chained signed roots (`R_pre_n`,
  `sig_n` rightmost, backward-chain verify) over ONE append-only log.
- §7 summary leaves — `(root, block, value_spent, leaf_count)` per past anchor —
  checked against the chain by the audit; consistency proofs between every pair
  of consecutive anchored roots.
- Full-chain audit in `auditBranch`, run by the CLI (`audit`), the resolver, and
  the browser verifier on every query.
- **`examples/oracle-a` is live**: real genesis + first chained root on the real
  OpenTimestamps calendars (2026-07-22), real Open-Meteo readings. Run
  `oracle upgrade` after calendar aggregation to flip PENDING → VERIFIED.

Remaining in Phase 2:

- `keylifecycle.ts` (§2c): rotation / revocation / succession / multisig leaves.
- `examples/counter-commitment` (§10.5).

## Phase 2b — The map (done) — §2b, §10.4

Done (see [ADR 0003](docs/adr/0003-grove.md)):

- `metadata.ts` + entry kinds `0x04`/`0x05`: self-description leaves (the
  authority) and parent index leaves (the cache), with `checkAttestation`
  enforcing bilateral parent/child attestation and detecting label
  contradictions (the child's signed word wins).
- The grove: an authority-free registry mapping genesis hashes to URLs, because
  OpenTimestamps is discovery-blind. The chain holds identity and relationships;
  the grove holds only location.
- **Live**: `examples/weather` (category branch indexing its children) and
  `examples/oracle-b` (§10.4 — MET Norway feed, bilateral attestation to the
  parent) on the real calendars; `oracle-a` remains one-sided by construction
  (its genesis predates the parent — immutably).
- The verifier navigates the grove, shows attestation status, and recomputes
  every relationship from chain data in the browser.

## Phase 3 — Liveness & streaming — §5, §4

- `heartbeat.ts`: SIGNED / ACTIVE_NO_COMMITMENT / ABSENT trichotomy.
- Four-force vector surfaced in the verifier UI.
- Nostr-shaped relay streaming of leaves with batch-anchored roots.
- Third-party / external summaries.
- Exportable canonical test vectors in `packages/vectors` (invariants currently
  live in `packages/core/test/`).

## Phase 4 — Hardening — §1, §2c, §8a

- Content-addressed availability mirrors.
- Multisig governance.
- Direct self-inscription (OP_RETURN or ordinal witness) as an alternate anchoring
  adapter, so a genuine per-root **fee** exists.
- §8a threat mitigations.
- Per-leaf inclusion-proof spot-checking as the large-log scale path (the audit
  currently recomputes the full chain, which is right at MVP scale).
