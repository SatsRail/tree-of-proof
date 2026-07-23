/**
 * The four forces (appendix §3).
 *
 * "Every node on the tree is weighted by four independent variables ... A node's
 * weight is not a single scalar the chain computes. It is a vector of recorded
 * quantities the reader interprets."
 *
 * This module only records the vector. It deliberately does NOT combine the forces
 * into a score — any weighting function w = f(t, fee, work, p, hv) "is the reader's
 * to choose". Building a scoring engine here would contradict the book (§ "The
 * Fingerprint": "Infrastructure takes signals and preserves them").
 *
 * Honesty note on `fee` (see docs/protocol/anchoring.md): under OpenTimestamps the
 * root is aggregated with thousands of others into one Bitcoin transaction, so
 * there is no meaningful per-oracle fee in the MVP. We report `"aggregated (OTS)"`
 * rather than fabricate a number. A real per-root fee only exists once the oracle
 * self-inscribes (a later-phase anchoring adapter).
 */

export type Fee = number | "aggregated (OTS)";

export interface FourForces {
  /** t = now - block_time(h), in seconds. Undefined until the anchor confirms. */
  timeSeconds: number | undefined;
  /** fee_paid(h): the inscriber's own sacrifice. "aggregated (OTS)" under OpenTimestamps. */
  fee: Fee;
  /** work = chainwork(tip) - chainwork(h), as a decimal string (bigint) or null if unknown. */
  work: string | null;
  /** p = distance_from_trunk(node). 0 = the trunk (Bitcoin) itself; a daily collection leaf is deeper. */
  proximity: number;
  /** hv = (H(datum || context) == committed_hash). The only dynamic force. */
  hashValid: boolean;
}

export interface ForcesInput {
  now: number;
  blockTime?: number;
  fee?: Fee;
  chainworkTip?: bigint;
  chainworkAtAnchor?: bigint;
  proximity: number;
  hashValid: boolean;
}

export function computeForces(input: ForcesInput): FourForces {
  const timeSeconds =
    input.blockTime === undefined ? undefined : Math.max(0, input.now - input.blockTime);
  const work =
    input.chainworkTip === undefined || input.chainworkAtAnchor === undefined
      ? null
      : (input.chainworkTip - input.chainworkAtAnchor).toString();
  return {
    timeSeconds,
    fee: input.fee ?? "aggregated (OTS)",
    work,
    proximity: input.proximity,
    hashValid: input.hashValid,
  };
}
