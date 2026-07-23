# ADR 0003 — The grove: discovery under a discovery-blind substrate

Status: accepted · Date: 2026-07-23

## Context

The book's tree assumes ordinal-style inscriptions: data ON the chain, so anyone
walking Bitcoin can enumerate every genesis and every root. OpenTimestamps — our
MVP anchor (ADR 0001) — does not put data on chain. It aggregates hashes into a
calendar's Merkle tree and commits one root per Bitcoin transaction. The proof is
a private file. Verification is real; **discovery is structurally impossible**.
Nothing on chain says a branch exists.

Two consequences, named honestly:

- A counter-commitment (§10.5) is hollow unless readers of the claim also FIND
  the dissent — "the bad signal is not hidden, it is flanked" requires a surface
  on which both are visible.
- This is The Index Problem applied to ourselves: the substrate can be
  incorruptible while the view is a hardcoded URL.

## Decision

Three-part mapping mechanism, strictly layered by authority:

1. **§2b metadata ON the chain (authority + attested cache).** Self-description
   leaves (entry kind `0x04`) declare what a branch is of, under its own key.
   Index leaves (`0x05`) let a parent catalog children BY GENESIS HASH.
   Bilateral attestation: a listed child counts only if the child's own genesis
   names the parent's genesis hash (`checkAttestation` in `core/metadata.ts`).
   One-sided listings render as what they are — text references. Label
   contradictions between a parent's index and a child's self-description are
   mechanically detectable, and the child's signed word wins.

2. **The grove OFF the chain (location, zero authority).** `grove.json`: a plain
   registry mapping genesis hashes (durable ids) to URLs (locations). Anyone can
   publish one; entries are verifiable (fetch the branch, recompute the genesis
   hash, audit the chain); nothing in the protocol trusts it. The chain holds
   identity and relationships; the grove holds only "where". "Maps still get
   made. There are always cartographers. But no cartographer redraws the
   streets."

3. **Later (Phase 4): self-inscription** (OP_RETURN / ordinal witness) makes
   geneses enumerable by walking Bitcoin itself; the grove demotes to a cache of
   what the chain already shows.

## Consequences

- Branch identity is the genesis hash, never the URL. Moving hosts breaks
  nothing; the grove entry updates, and the reader re-derives the hash.
- The demo grove carries the real asymmetry: `oracle-b`'s genesis names the
  `weather` parent (bilateral ✓); `oracle-a`'s genesis predates the parent and
  cannot be amended (geneses are immutable), so the parent's listing of it stays
  one-sided forever. This is the §2a pricing working, not a bug: adoption of a
  parent is a child's signed, paid act, and history that did not do it cannot
  be retconned into having done it.
- The verifier navigates FROM the grove but verifies AGAINST the chains: every
  relationship line it shows is recomputed from genesis pointers and index
  leaves, in the browser.
