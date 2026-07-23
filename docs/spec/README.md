# Normative source

The normative specification of the Tree of Proof is the appendix **"The
Implementation Sketch"** in the book *Was Never About Money* (public reading
surface: [book.satsrail.com](https://book.satsrail.com)). The narrative chapter
"The Tree of Proof" gives the same architecture in prose.

The appendix text is **not vendored into this repository**: it is a chapter of a
published book. If you want a local normative copy, drop the appendix markdown in
this directory as `appendix.md` — nothing else references it by path.

What this repo *does* pin, at the byte level, lives in
[`../protocol/`](../protocol/):

- [`hashing.md`](../protocol/hashing.md) — SHA-256, RFC 6962 node hashing, the odd-leaf rule.
- [`domain-separation.md`](../protocol/domain-separation.md) — the tag registry.
- [`serialization.md`](../protocol/serialization.md) — the canonical TLV/varint grammar.
- [`anchoring.md`](../protocol/anchoring.md) — OpenTimestamps, and the honest treatment of the Value force.
- [`threat-model.md`](../protocol/threat-model.md) — appendix §8a and §9, mapped to implementation reality.

## Section map

The appendix is organized §1–§10. The implementation tracks it as:

| § | Title | Module(s) |
|---|---|---|
| §1 | Properties the substrate must carry | (design constraint; see `anchoring.md`) |
| §2 | The Fingerprint primitive | `core/fingerprint.ts`, `core/context.ts`, `core/hash.ts` |
| §2a | A branch (genesis, chained signed roots) | `core/branch.ts` + `core/merkle.ts` — see [ADR 0002](../adr/0002-branch-model.md) |
| §2b | Branch metadata | Phase 3 `core/metadata.ts` |
| §2c | Key lifecycle | Phase 3 `core/keylifecycle.ts` |
| §3 | The four forces | `core/forces.ts` |
| §4 | Collections and the hierarchy of weight | day segments in `core/branch.ts`, `anchor-ots/` |
| §5 | Legible silence | Phase 3 `core/heartbeat.ts` |
| §7 | Branches in time (consistency, summary leaf) | `core/consistency.ts` + summary entries in `core/branch.ts` |
| §8/§8a | Self-enforcement / threat model | `docs/protocol/threat-model.md` |
| §9 | The eight seams | `docs/protocol/threat-model.md` |
| §10 | What to build first | `apps/oracle/`, `apps/verifier/`, `examples/` (oracle-a is LIVE) |
