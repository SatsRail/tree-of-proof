# Anchoring

## MVP substrate: OpenTimestamps

Appendix §10.2: *"Daily inscription. One Merkle root per day, anchored via
OpenTimestamps."* §4 names OTS as "the existing reference implementation of the
batching pattern."

Two things get anchored, both 32-byte hashes handed to OpenTimestamps:

1. **The genesis hash** at `init` — "the chain begins with a genesis inscription"
   (§2a). This is the branch's birth certificate on the substrate.
2. **Each chained root R_n** at every `anchor` — the §2a extension roots, one per
   day in the §10 cadence.

OTS aggregates each hash (with thousands of other users' hashes) into a Merkle
tree whose root is committed by a single Bitcoin transaction via a calendar
server. Once that transaction confirms, the `.ots` proof upgrades to a path that
pins the hash to a concrete Bitcoin block. All of this is isolated in
`packages/anchor-ots/`; the pure core never imports it.

The TypeScript client is `@lacrypta/typescript-opentimestamps` (its only runtime
dependency is `@noble/hashes`, matching the core). The read/verify path is pure TS
so the browser verifier needs no server.

## The PENDING window is a protocol state, not a bug

A fresh `.ots` proof carries only a calendar attestation; the Bitcoin attestation
arrives when the calendar's aggregation transaction confirms (typically a few
hours). Until then every verifier honestly reports **PENDING**. Run

```
node apps/oracle/src/cli.ts upgrade --dir <data-dir>
```

once the calendar has anchored: it upgrades every pending proof (genesis + days),
refreshes the cached resolutions, and the same dataset then verifies as
**VERIFIED** with a concrete block height. Republish the dataset after upgrading.

## Proof resolution and query results

The OTS adapter checks the receipt's digest against the requested root, then uses external verification services to look for Bitcoin attestations. Its returned resolution is cached in the published dataset.

The current CLI/browser query resolver trusts that cache. It does not itself verify the OTS proof, even though it audits the local signed history. A published CONFIRMED value can therefore produce a VERIFIED query result without an independently checked Bitcoin proof. The [book-example audit](../reviews/2026-09-07-book-example.md) reproduces this limitation. The read path needs checked proof resolution before its label can support the stronger claim.

A compact status object does not carry a complete verification path. Preserve the actual receipt, verify its root binding, and state how the Bitcoin history used by the verifier is authenticated.

## The Value force under OTS (an honesty note)

Appendix §3 reports Value as two separate signals: `fee = fee_paid(h)` (the anchoring transaction's fee) and `work = chainwork(tip) − chainwork(h)` (what the
network piled on top).

Under OpenTimestamps there is **no meaningful per-oracle fee**: the anchoring
transaction is shared across thousands of aggregated hashes, so no single oracle
"paid" for its root. We therefore:

- compute `work` only when the caller supplies chainwork at the tip and anchor;
  otherwise `computeForces` returns null. A timestamp receipt alone does not
  supply validated chainwork, and
- report `fee` as the literal string **`"aggregated (OTS)"`** rather than
  fabricating a number.

A genuine per-root fee only exists once the oracle self-inscribes (a later-phase
anchoring adapter). Pretending otherwise would corrupt the exact signal the four
forces exist to preserve. See `core/forces.ts`.

## Bitcoin-chain trust boundary

The adapter uses public explorer verification services and obtains a block time through a configurable source. That is an external trust assumption. Choosing another time source alone does not make the client independently validate Bitcoin consensus or chainwork. A complete independent verification policy needs a validated chain source and a read path that actually checks the proof against it. No such policy is established merely by displaying a block height.
