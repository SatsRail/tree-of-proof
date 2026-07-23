/**
 * Verification result vocabulary (appendix §10.3).
 *
 * "A public verifier. A static page that takes the public key, a date, and an
 * observation, and returns VERIFIED / REJECTED / ABSENT. No UI. No login. No
 * admin. Just the check."
 *
 * The vocabulary reconciles §7 (ANCHORED/PENDING/ABSENT) with §10:
 *   VERIFIED — committed, signed, chained to the genesis, root confirmed on Bitcoin.
 *   REJECTED — a record exists but a check fails: hash validity, a signature, the
 *              chain audit, or the anchor binding (§1 "visible falling").
 *   ABSENT   — nothing published for the queried (key, date); nothing can be inferred.
 *   PENDING  — all checks pass but the Bitcoin anchor has not confirmed yet
 *              (OpenTimestamps aggregation lag is real; the state names it).
 *
 * The decision procedure itself lives in dataset.ts (`resolveBranchQuery`), which
 * the oracle CLI and the browser verifier share byte-for-byte.
 */

export type VerifyStatus = "VERIFIED" | "REJECTED" | "ABSENT" | "PENDING";

export interface VerifyResult {
  status: VerifyStatus;
  reason: string;
  details: {
    /** hex commitment of the matched fingerprint. */
    commitment?: string;
    /** hex root of the anchored extension the observation sits under. */
    root?: string;
    /** Bitcoin block height of the confirmed anchor. */
    blockHeight?: number;
    /** Bitcoin block header time (unix seconds) of the confirmed anchor. */
    blockTime?: number;
    /** How many chain links verified back toward the genesis during the audit. */
    linksVerified?: number;
  };
}
