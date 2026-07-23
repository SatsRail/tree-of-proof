/**
 * The anchoring port.
 *
 * The pure core (`@top/core`) never talks to Bitcoin or OpenTimestamps. Everything
 * that touches the network lives behind this interface, so the read path (verify,
 * browser-safe) can diverge from the write path (stamp, Node) and so the substrate
 * can be swapped (OpenTimestamps today; direct OP_RETURN / ordinal inscription
 * later) without reshaping the core or the verifier.
 */

import type { ResolvedAnchor } from "@top/core";

/** An opaque anchoring receipt. For the OTS adapter this wraps an `.ots` proof. */
export interface AnchorReceipt {
  /** Proof bytes (an OpenTimestamps `.ots` file for the OTS adapter). */
  proof: Uint8Array;
  /** True once the proof carries a Bitcoin attestation (has been upgraded). */
  upgraded: boolean;
}

export interface AnchorProvider {
  /** Commit a 32-byte Merkle root to the substrate; returns a (pending) receipt. */
  stamp(root: Uint8Array): Promise<AnchorReceipt>;
  /** Try to upgrade a pending receipt to one carrying a Bitcoin attestation. */
  upgrade(receipt: AnchorReceipt): Promise<AnchorReceipt>;
  /**
   * Resolve a receipt to a {@link ResolvedAnchor}, checking the proof actually
   * commits to `root`. Returns status PENDING until the anchor confirms on Bitcoin.
   */
  resolve(root: Uint8Array, receipt: AnchorReceipt): Promise<ResolvedAnchor>;
}
