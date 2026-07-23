/**
 * RFC 6962 consistency proofs (appendix §7).
 *
 * "What makes append-only mechanically enforceable rather than merely declared is
 * the consistency proof: a short cryptographic receipt that root_{k+1} is a
 * prefix-extension of root_k ... Certificate Transparency runs on exactly this
 * pattern; it ports directly into the Tree of Proof."
 *
 * A consistency proof between an old tree of `m` leaves and a new tree of `n`
 * leaves (m <= n, sharing the same first m entries) lets a verifier confirm the
 * old root is a prefix of the new one, without re-reading every leaf. This is what
 * stops a branch operator from "quietly dropping an old leaf and re-rooting around
 * the gap".
 *
 * Generation follows RFC 6962 §2.1.2 PROOF/SUBPROOF; verification reconstructs both
 * the old and new roots from the proof.
 */

import { hashNode } from "./hash.ts";
import { merkleRoot } from "./merkle.ts";
import { equalBytes } from "./encoding.ts";

function largestPowerOfTwoLessThan(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

/** Root of the sub-range entries[start:end], using the validated RFC 6962 MTH. */
function rangeRoot(entries: Uint8Array[], start: number, end: number): Uint8Array {
  return merkleRoot(entries.slice(start, end));
}

function subproof(
  m: number,
  entries: Uint8Array[],
  start: number,
  end: number,
  b: boolean,
): Uint8Array[] {
  const n = end - start;
  if (m === n) {
    return b ? [] : [rangeRoot(entries, start, end)];
  }
  const k = largestPowerOfTwoLessThan(n);
  if (m <= k) {
    return [...subproof(m, entries, start, start + k, b), rangeRoot(entries, start + k, end)];
  }
  return [...subproof(m - k, entries, start + k, end, false), rangeRoot(entries, start, start + k)];
}

/** Consistency proof that the first `m` entries' tree is a prefix of the full `entries` tree. */
export function consistencyProof(entries: Uint8Array[], m: number): Uint8Array[] {
  const n = entries.length;
  if (!Number.isInteger(m) || m < 1 || m > n) {
    throw new RangeError(`consistencyProof: m (${m}) must be in [1, ${n}]`);
  }
  if (m === n) return [];
  return subproof(m, entries, 0, n, true);
}

/**
 * Verify a consistency proof: that a tree of `m` leaves with root `firstRoot` is a
 * prefix of a tree of `n` leaves with root `secondRoot` (RFC 6962 §2.1.2).
 */
export function verifyConsistency(
  m: number,
  n: number,
  firstRoot: Uint8Array,
  secondRoot: Uint8Array,
  path: Uint8Array[],
): boolean {
  if (m < 1 || m > n) return false;
  if (m === n) return path.length === 0 && equalBytes(firstRoot, secondRoot);

  let fn = m - 1;
  let sn = n - 1;
  while ((fn & 1) === 1) {
    fn >>= 1;
    sn >>= 1;
  }

  let p = 0;
  let fr: Uint8Array;
  let sr: Uint8Array;
  if (fn !== 0) {
    if (p >= path.length) return false;
    fr = path[p]!;
    sr = path[p]!;
    p++;
  } else {
    // m is a power of two: the old root itself is the seed.
    fr = firstRoot;
    sr = firstRoot;
  }

  while (fn !== 0) {
    if (p >= path.length) return false;
    if ((fn & 1) === 1 || fn === sn) {
      fr = hashNode(path[p]!, fr);
      sr = hashNode(path[p]!, sr);
      p++;
      if ((fn & 1) === 0) {
        do {
          fn >>= 1;
          sn >>= 1;
        } while ((fn & 1) === 0 && fn !== 0);
      }
    } else {
      sr = hashNode(sr, path[p]!);
      p++;
    }
    fn >>= 1;
    sn >>= 1;
  }

  while (sn !== 0) {
    if (p >= path.length) return false;
    sr = hashNode(sr, path[p]!);
    p++;
    sn >>= 1;
  }

  return p === path.length && equalBytes(fr, firstRoot) && equalBytes(sr, secondRoot);
}
