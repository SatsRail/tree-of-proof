# Tree of Proof

A reference implementation of the **Tree of Proof** — a Bitcoin-anchored substrate
of signed, cost-priced commitments. It is the companion to the appendix ("The
Implementation Sketch") of the book *Was Never About Money*.

The book's appendix is a spec, not a product. Its closing line:

> The tree does not need to be built. It needs to be used.

This repository is the smallest honest answer to *"could I build this?"* — the
appendix's own §10 build order, composed only from established primitives
(SHA-256, BIP340 Schnorr, Merkle trees, OpenTimestamps, RFC 6962 consistency
proofs). **No new cryptography. No token. No new chain.**

## The one property that matters

Appendix §1: **verifiability without a referee.** The verifier is a static page.
It runs the *same* verification code the oracle runs — in your browser, with no
server, no login, no admin in the trust path. That constraint is why the whole
stack is TypeScript on the audited [`@noble`](https://paulmillr.com/noble/) crypto
libraries: one codebase, Node and browser both.

## Layout

```
packages/
  core/         @top/core — PURE protocol. No I/O. The only module the oracle
                and the browser verifier both import. (SHA-256, RFC 6962 Merkle
                + consistency, BIP340 fingerprints, collections, four forces,
                end-to-end verify.)
  anchor-ots/   @top/anchor-ots — the anchoring port + OpenTimestamps adapter.
                All Bitcoin/OTS I/O is isolated here.
  vectors/      @top/vectors — canonical test vectors.
apps/
  oracle/       Node CLI: observe a source, build & sign a daily Merkle root,
                anchor it via OpenTimestamps.
  verifier/     Static page: public key + date + observation ->
                VERIFIED / REJECTED / ABSENT / PENDING.
docs/
  spec/         Pointer to the normative source (the book appendix).
  protocol/     This implementation's engineering spec (the byte-level choices).
examples/       oracle-a, oracle-b, counter-commitment (appendix §10.1/4/5).
```

## What maps to what (appendix §)

| Appendix § | Where |
|---|---|
| §2 Fingerprint, domain separation, versioning | `core/fingerprint.ts`, `core/context.ts`, `core/hash.ts`, `core/anchor.ts` |
| §2a Branch (chained signed Merkle roots) | `core/merkle.ts` (branch chaining is Phase 2, see ROADMAP) |
| §3 Four forces | `core/forces.ts` |
| §4 Collections + OTS batching | `core/collection.ts`, `packages/anchor-ots/` |
| §7 Consistency proofs + summary leaf | `core/consistency.ts` (summary leaf is Phase 2) |
| §10 Verifier + oracle CLI | `apps/verifier/`, `apps/oracle/` |

## Develop

Requires Node ≥ 23.6 (this repo pins 25.8.1 via `.tool-versions`). Node runs the
TypeScript sources directly (type-stripping) and provides the test runner — no
build step for the core.

```bash
npm install
npm test        # runs the whole test suite
npm run typecheck
```

## Status

Phase 1 (the §10 MVP) is the current target. See [ROADMAP.md](ROADMAP.md) for the
phase plan and [docs/protocol/](docs/protocol/) for the normative byte-level
choices. The eight seams (appendix §9) are documented, not solved — a builder is
expected to meet all eight.

## License

MIT. See [LICENSE](LICENSE).
