# ADR 0002 — One growing log: the branch model

Status: accepted · Date: 2026-07-22

## Context

Phase 1 shipped independent daily collections: each day a fresh Merkle tree,
independently signed, listed in an unsigned `index.json`. That satisfied §4 but
carried a conceptual hole against the book: no identity continuity (§2a's chained
signatures were missing) and no content continuity (§7's consistency proofs had
nothing to bind). An operator could silently drop a whole day; the index was a
cache with no authority behind it.

## Decision

The branch is **one append-only Merkle log**, re-anchored as it grows. This is the
reading on which §2a and §7 compose instead of competing:

- Each anchor event appends a segment (the day's fingerprint entries + a §7
  summary leaf) and then the §2a chain signature as the rightmost leaf:
  `R_pre_n = MTH(log + segment)`, `sig_n = Sign(H("branch:v1:", R_pre_n, R_{n-1},
  pubkey))`, `R_n = MTH(log + segment + sig_n)`. The first link's `R_{n-1}` is the
  genesis hash.
- Because the log only appends, `R_{n-1}`'s tree is a prefix of `R_n`'s, so RFC
  6962 consistency proofs apply directly between consecutive anchored roots —
  §2a gives identity continuity, §7 gives content continuity, and both are
  auditable from the published data alone.
- The genesis (§2a) is anchored at `init`: the branch's birth is itself on the
  substrate.
- Verification re-audits the whole chain on every query (genesis proof of
  possession, every link signature, every consistency proof, every fingerprint
  signature). At MVP scale this costs milliseconds; per-leaf inclusion-proof
  spot-checking is the documented scale path, not the default.

Consequences for Phase 1 constructs:

- **`collection.ts` is removed** (pre-release, never inscribed). The §4 "signed
  collection" is realized as a day segment of the branch; the `collection:v1:`
  domain tag is retired.
- **Leaf entries carry a one-byte type discriminant** (`0x01` fingerprint, `0x02`
  chain-sig, `0x03` summary) so entry kinds cannot be confused — the leaf-layer
  analogue of domain separation.
- `index.json` remains, explicitly documented as a cache; `branch.json` (genesis +
  anchor list) plus the day files are what the audit consumes.

## Consequences

- Dropping, reordering, or rewriting any anchored day now breaks every later link
  signature AND the consistency chain — mechanically detectable by any reader
  (tested: drop-a-day, rewrite-history, lying-summary, foreign-key).
- A summary leaf that contradicts the chain is detected even though the operator
  signed it.
- The browser verifier walks the full chain client-side; "an agent in an audit
  walks the chain" is the default behavior, not an option.
