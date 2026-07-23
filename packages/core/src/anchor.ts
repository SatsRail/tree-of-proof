/**
 * Anchor tuple (appendix §2).
 *
 * The durable anchor is `A = (txid, header(h), inclusion_proof(txid, h))`: the
 * transaction, the block header, and the proof the transaction is in that block.
 * The pure core does not talk to Bitcoin or OpenTimestamps; the `anchor-ots`
 * adapter resolves an anchored root down to a concrete block and hands the core
 * a {@link ResolvedAnchor}. Keeping the full tuple in the type from day one means
 * moving off OpenTimestamps to direct self-inscription later (appendix §2's
 * witness/OP_RETURN note) does not reshape the verifier.
 */

export type AnchorStatus = "CONFIRMED" | "PENDING";

export interface ResolvedAnchor {
  /** The Merkle root that was anchored (the signed collection/branch root). */
  root: Uint8Array;
  /** CONFIRMED once the anchor resolves to a Bitcoin block; PENDING until then. */
  status: AnchorStatus;
  /** Block height the root is anchored at (present iff CONFIRMED). Used for §3 time/work. */
  blockHeight?: number;
  /** Block header time in unix seconds (present iff CONFIRMED). t = now - blockTime. */
  blockTime?: number;
  /** Anchoring transaction id, when the adapter can supply one. */
  txid?: string;
}
