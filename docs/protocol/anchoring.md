# Anchoring

## MVP substrate: OpenTimestamps

Appendix §10.2: *"Daily inscription. One Merkle root per day, anchored via
OpenTimestamps."* §4 names OTS as "the existing reference implementation of the
batching pattern."

The oracle signs a daily collection root and hands the 32-byte root to
OpenTimestamps. OTS aggregates it (with thousands of other users' hashes) into a
Merkle tree whose root is committed by a single Bitcoin transaction via a calendar
server. Once that transaction confirms, the `.ots` proof upgrades to a path that
pins the oracle's root to a concrete Bitcoin block. All of this is isolated in
`packages/anchor-ots/`; the pure core never imports it.

The TypeScript client is `@lacrypta/typescript-opentimestamps` (its only runtime
dependency is `@noble/hashes`, matching the core). The read/verify path is pure TS
so the browser verifier needs no server.

## The anchor tuple

`core/anchor.ts` models the full appendix §2 anchor `A = (txid, header(h),
inclusion_proof)` as a `ResolvedAnchor`. The adapter resolves an anchored root to
`{ status, blockHeight, blockTime, txid }`. Modeling the whole tuple from day one
means a later move to direct self-inscription (OP_RETURN or an ordinal witness
path) does not reshape the verifier.

## The Value force under OTS (an honesty note)

Appendix §3 reports Value as two separate signals: `fee = fee_paid(h)` (the
inscriber's own sacrifice) and `work = chainwork(tip) − chainwork(h)` (what the
network piled on top).

Under OpenTimestamps there is **no meaningful per-oracle fee**: the anchoring
transaction is shared across thousands of aggregated hashes, so no single oracle
"paid" for its root. We therefore:

- report `work` honestly (it is real — the OTS proof pins the root to a specific
  block, and chainwork above that block is a fact), and
- report `fee` as the literal string **`"aggregated (OTS)"`** rather than
  fabricating a number.

A genuine per-root fee only exists once the oracle self-inscribes (a later-phase
anchoring adapter). Pretending otherwise would corrupt the exact signal the four
forces exist to preserve. See `core/forces.ts`.

## The "no referee" trust boundary

Appendix §1: verifiability without a referee. The honest edge is that confirming a
Merkle root really sits in a Bitcoin block ultimately wants a Bitcoin full node,
which a browser cannot run. The verifier's block-header source
(`anchor-ots/bitcoin-header.ts`) is therefore an **explicit, swappable trust
assumption**: for the MVP it cross-checks headers from one or more public
explorers; a deeper audit points it at your own node or a shipped chainwork
checkpoint. This is documented as a knob, not hidden as a default.
