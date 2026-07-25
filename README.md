# Tree of Proof

A reference implementation of the **Tree of Proof** — a Bitcoin-anchored substrate
of signed, cost-priced commitments. It is the companion to the appendix ("The
Implementation Sketch") of the book
[*Was Never About Money*](https://book.satsrail.com).

The book's appendix is a spec, not a product. Its closing line:

> The tree does not need to be built. It needs to be used.

This repository is the smallest honest answer to *"could I build this?"* — the
appendix's own §10 build order, composed only from established primitives
(SHA-256, BIP340 Schnorr, Merkle trees, OpenTimestamps, RFC 6962 consistency
proofs). **No new cryptography. No token. No new chain.**

And it is not only architecture: [`examples/oracle-a`](examples/README.md) is a
**live branch** — a real genesis and a real chained root, submitted to the real
OpenTimestamps calendars on 2026-07-22, over real Reykjavík weather readings.
"What is missing is not architecture. It is inscription."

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
                + consistency, BIP340 fingerprints, the chained branch with
                genesis + summary leaves, four forces, the query resolver.)
  anchor-ots/   @top/anchor-ots — the anchoring port + OpenTimestamps adapter.
                All Bitcoin/OTS I/O is isolated here.
  vectors/      @top/vectors — reserved for exportable test vectors; the
                canonical invariants currently live in packages/core/test/.
apps/
  oracle/       Node CLI: init (genesis) · observe · anchor (extend the chain) ·
                upgrade (OTS proofs) · audit · verify.
  verifier/     Static page: public key + date + observation ->
                VERIFIED / REJECTED / ABSENT / PENDING, auditing the whole
                chain in the browser.
docs/
  spec/         Pointer to the normative source (the book appendix).
  protocol/     This implementation's engineering spec (the byte-level choices).
  adr/          Architecture decision records.
examples/       oracle-a (a LIVE branch with real OTS proofs); oracle-b and
                counter-commitment to come (appendix §10.4–5).
```

## What maps to what (appendix §)

| Appendix § | Where |
|---|---|
| §2 Fingerprint, domain separation, versioning | `core/fingerprint.ts`, `core/context.ts`, `core/hash.ts`, `core/anchor.ts` |
| §2a Branch: genesis + chained signed Merkle roots | `core/branch.ts` (genesis, `sig_n`-rightmost links, full audit) |
| §2b Branch metadata: self-description + index + bilateral attestation | `core/metadata.ts`, entry kinds in `core/branch.ts`; grove = ADR 0003 |
| §3 Four forces | `core/forces.ts` |
| §4 Collections + OTS batching | day segments in `core/branch.ts`, `packages/anchor-ots/` |
| §7 Consistency proofs + summary leaf | `core/consistency.ts`, summary entries in `core/branch.ts` |
| §10 Verifier + oracle CLI | `apps/verifier/`, `apps/oracle/`, resolver in `core/dataset.ts` |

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

Phase 1 (the §10 MVP), the Phase 2 core (§2a chained branch with genesis, §7
summary leaves + consistency audit), and the §2b map (self-description + index
leaves, bilateral attestation, the grove) are done. `examples/` is a **live
grove**: a category branch and two independent Reykjavík oracles (Open-Meteo and
MET Norway — §10.4) on the real OpenTimestamps calendars. Dropping, reordering,
or rewriting an anchored day breaks every later link signature and the
consistency chain — mechanically detectable by any reader. See
[ROADMAP.md](ROADMAP.md) for what remains
(key lifecycle, counter-commitment, heartbeats) and
[docs/protocol/](docs/protocol/) for the normative byte-level choices. The eight
seams (appendix §9) are documented, not solved — a builder is expected to meet
all eight.

## License

MIT. See [LICENSE](LICENSE).
