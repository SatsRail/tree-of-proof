# Tree of Proof

A reference implementation exploring signed records, append-only histories, and Bitcoin timestamping. It is the technical companion to *Was Never About Money*.

The book follows the problem through a concrete example. This repository holds the implementation, detailed design, and work needed to determine what the arrangement can establish. It uses established primitives rather than a new token or chain.

## Start here

- [Book companion design archive](docs/design/README.md): the longer Implementation Sketch and Part VI research material, preserved at a named book revision.
- [Specification boundaries](docs/spec/README.md): implemented v1 versus the later design sketch. The shortened book appendix is no longer treated as the normative source.
- [Example audit](docs/reviews/2026-09-07-book-example.md): reproducible checks, the recorded unit-labeling mistake, and limitations found during the editorial review.
- [Protocol documentation](docs/protocol/) and [roadmap](ROADMAP.md): current formats and remaining implementation work.

## Status of the example

The repository contains historical Reykjavík weather-feed records and a category branch. Local signature/history audits pass for the supplied records. Oracle-a preserves a wind value under the wrong unit label and later discloses the problem in a signed description. This shows a mistake retained in a verifiable local history; it does not independently establish the weather or the accuracy of the feed.

As inspected on September 7, 2026, all seven stored OpenTimestamps receipts contain pending attestations, with no Bitcoin attestation embedded. No completed Bitcoin inclusion proof is claimed for those retained files. The query verifier also trusts cached confirmation status; its `VERIFIED` label alone is not independent evidence of anchoring. See the audit for the reproduced limitation and the distinction between the query resolver and proof adapter.

## Layout

| Path | Purpose |
| --- | --- |
| packages/core | Hashing, encoding, fingerprints, Merkle trees, branches, metadata, and query resolver; pure protocol code. |
| packages/anchor-ots | Timestamp receipt and external verification adapter. |
| packages/vectors | Reserved for exportable vectors; current invariants are tested in core/test. |
| apps/oracle | CLI to create, observe, extend, audit, and upgrade a branch. |
| apps/verifier | Browser interface using the query resolver, with the limitation above. |
| examples | Preserved public data and receipts; private keys remain ignored. |
| docs/protocol | Implemented format documentation and trust assumptions. |
| docs/design | Historical book proposal and research context. |
| docs/reviews | Reproducible findings about what the implementation demonstrates. |

## Develop and examine

Requires Node ≥23.6; the repository pins 25.8.1. The sources run through Node's TypeScript support.

```sh
npm install
npm test
npm run typecheck
node docs/reviews/2026-09-07-book-example-check.mjs
```

The focused audit is read-only and offline. It does not load signing keys, submit commitments, upgrade receipts, or rewrite example records. CLI anchoring defaults to a labeled mock provider unless real OTS is explicitly selected; a mock result is not a Bitcoin proof.

Changes to the design archive do not change the implemented format. Changes to a future format must not reinterpret existing signed records. A useful next comparison is whether readers learn more, at acceptable cost, than they do from the same evidence in a simpler signed replicated archive.

## License

MIT. See [LICENSE](LICENSE). The design archive retains the book's existing quotations and attributions; those quotations remain the work of their credited authors.
