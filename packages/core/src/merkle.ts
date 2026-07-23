/**
 * RFC 6962 (Certificate Transparency) Merkle tree.
 *
 * Appendix §2a defines a branch as "a Merkle tree" and §4 batches many
 * observations into "a tree, signs the root, and inscribes the signed root".
 * §2 pins the hashing convention to Certificate Transparency: distinct leaf/node
 * prefixes and one declared odd-leaf rule. We follow RFC 6962 exactly:
 *
 *   MTH({})        = SHA256("")
 *   MTH({d0})      = SHA256(0x00 || d0)
 *   MTH(D[0:n]), n>1:
 *       k = largest power of two strictly less than n
 *       MTH = SHA256(0x01 || MTH(D[0:k]) || MTH(D[k:n]))
 *
 * The odd-leaf rule is RFC 6962's (promote a lone subtree unchanged). We do NOT
 * use Bitcoin's duplicate-last-hash rule, which admits the CVE-2012-2459 second-
 * preimage ambiguity. See docs/protocol/hashing.md.
 *
 * `entries` are raw leaf byte-strings (e.g. a canonical leaf record); leaf
 * hashing is applied internally at the base of the tree.
 */

import { hashLeaf, hashNode, EMPTY_TREE_HASH } from "./hash.ts";
import { equalBytes } from "./encoding.ts";

export interface InclusionProof {
  /** Zero-based index of the leaf within the tree. */
  index: number;
  /** Number of leaves in the tree the proof is against. */
  treeSize: number;
  /** Sibling hashes from the leaf up to the root (RFC 6962 audit path order). */
  auditPath: Uint8Array[];
}

/** Largest power of two strictly less than `n` (requires n >= 2). */
function largestPowerOfTwoLessThan(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

function mth(entries: Uint8Array[], start: number, end: number): Uint8Array {
  const n = end - start;
  if (n === 0) return EMPTY_TREE_HASH;
  if (n === 1) return hashLeaf(entries[start]!);
  const k = largestPowerOfTwoLessThan(n);
  return hashNode(mth(entries, start, start + k), mth(entries, start + k, end));
}

/** Merkle Tree Hash (RFC 6962 root) over the given entries. */
export function merkleRoot(entries: Uint8Array[]): Uint8Array {
  return mth(entries, 0, entries.length);
}

function buildPath(
  entries: Uint8Array[],
  start: number,
  end: number,
  m: number,
  out: Uint8Array[],
): void {
  const n = end - start;
  if (n <= 1) return;
  const k = largestPowerOfTwoLessThan(n);
  if (m < k) {
    buildPath(entries, start, start + k, m, out);
    out.push(mth(entries, start + k, end));
  } else {
    buildPath(entries, start + k, end, m - k, out);
    out.push(mth(entries, start, start + k));
  }
}

/** Number of audit-path nodes an honest proof carries for `index` in a tree of `treeSize` leaves. */
function expectedPathLength(index: number, treeSize: number): number {
  if (treeSize <= 1) return 0;
  const k = largestPowerOfTwoLessThan(treeSize);
  return index < k
    ? 1 + expectedPathLength(index, k)
    : 1 + expectedPathLength(index - k, treeSize - k);
}

/** Produce an RFC 6962 inclusion (audit) proof for the leaf at `index`. */
export function inclusionProof(entries: Uint8Array[], index: number): InclusionProof {
  const n = entries.length;
  if (!Number.isInteger(index) || index < 0 || index >= n) {
    throw new RangeError(`inclusionProof: index ${index} out of range for tree of size ${n}`);
  }
  const auditPath: Uint8Array[] = [];
  buildPath(entries, 0, n, index, auditPath);
  return { index, treeSize: n, auditPath };
}

/**
 * Recompute the root implied by a leaf entry and its inclusion proof, using the
 * RFC 6962 §2.1.1 audit-path verification algorithm. Returns null on a malformed
 * proof (index out of range, or audit path of the wrong length).
 */
export function rootFromInclusionProof(
  leafEntry: Uint8Array,
  proof: InclusionProof,
): Uint8Array | null {
  const { index, treeSize, auditPath } = proof;
  if (!Number.isInteger(index) || index < 0 || index >= treeSize) return null;
  // Reject proofs whose audit path is the wrong length for this (index, treeSize).
  if (auditPath.length !== expectedPathLength(index, treeSize)) return null;

  let fn = index;
  let sn = treeSize - 1;
  let r = hashLeaf(leafEntry);

  for (const p of auditPath) {
    if (fn === sn || (fn & 1) === 1) {
      r = hashNode(p, r);
      if ((fn & 1) === 0) {
        do {
          fn >>= 1;
          sn >>= 1;
        } while ((fn & 1) === 0 && fn !== 0);
      }
    } else {
      r = hashNode(r, p);
    }
    fn >>= 1;
    sn >>= 1;
  }

  // A well-formed audit path consumes exactly enough levels to reach the root.
  if (sn !== 0) return null;
  return r;
}

/** Verify that `leafEntry` is included at `proof.index` in a tree with root `root`. */
export function verifyInclusion(
  leafEntry: Uint8Array,
  proof: InclusionProof,
  root: Uint8Array,
): boolean {
  const computed = rootFromInclusionProof(leafEntry, proof);
  return computed !== null && equalBytes(computed, root);
}
