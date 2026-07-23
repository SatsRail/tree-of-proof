/**
 * Hashing layer for the Tree of Proof.
 *
 * Two distinct hashing disciplines live here, and they are deliberately kept
 * apart:
 *
 *  1. {@link H} — domain-separated, length-prefixed protocol hashing. Every
 *     signed or committed protocol digest goes through this. Appendix §2:
 *     "every hash and signature is computed over a domain-tagged input
 *     (H(\"fingerprint:v1:\" || ...))" and "every concatenated input is
 *     length-prefixed". This makes a digest produced in one context unusable in
 *     another, and makes the concatenation unambiguous.
 *
 *  2. {@link hashLeaf} / {@link hashNode} — RFC 6962 (Certificate Transparency)
 *     Merkle node hashing, with the leaf prefix 0x00 and internal prefix 0x01.
 *     These intentionally follow RFC 6962 byte-for-byte (no extra domain tag, no
 *     length prefix on fixed-width child hashes) so the tree can be cross-checked
 *     against RFC 6962 known-answer vectors.
 *
 * The base primitive is single SHA-256 (RFC 6962's hash, and the one the
 * appendix's Merkle/consistency machinery tracks).
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";
import { encodeUvarint } from "./encoding.ts";

/** Protocol version. Every domain tag embeds it so a future format change cannot be misread as v1. */
export const PROTOCOL_VERSION = "v1";

/**
 * Domain-separation tag registry (appendix §2 "Domain separation").
 *
 * Every value MUST be unique and MUST embed the protocol version. Adding a new
 * hashed/signed structure means adding a tag here first. Documented in
 * docs/protocol/domain-separation.md.
 */
export const DomainTag = {
  /** §2 atomic signed observation: commitment = H(Fingerprint, datum, contextBytes). */
  Fingerprint: "fingerprint:v1:",
  /** §2a genesis inscription: signing hash H(Genesis, payload) and id H(Genesis, payload, sig). */
  Genesis: "genesis:v1:",
  /** §2a branch root-chain link signature: H(BranchRoot, R_pre_n, R_{n-1}, pubkey). */
  BranchRoot: "branch:v1:",
  /** §7 summary leaf. */
  Summary: "summary:v1:",
  /** §5 liveness heartbeat. */
  Heartbeat: "heartbeat:v1:",
  /** §2c key-lifecycle leaves (rotation / revocation / succession / multisig). */
  KeyLifecycle: "keylifecycle:v1:",
  /** §2b branch self-description leaf. */
  SelfDescription: "selfdesc:v1:",
  /** §2b parent index leaf. */
  IndexLeaf: "index:v1:",
} as const;

export type DomainTagValue = (typeof DomainTag)[keyof typeof DomainTag];

const textEncoder = new TextEncoder();

/** Base primitive: single SHA-256. Isomorphic — @noble/hashes runs identically in Node and the browser. */
export function sha256Hash(data: Uint8Array): Uint8Array {
  return sha256(data);
}

/**
 * Domain-separated, length-prefixed hash.
 *
 *   H(tag, p1, p2, ...) = SHA256( utf8(tag) || uvarint(|p1|)||p1 || uvarint(|p2|)||p2 || ... )
 */
export function H(tag: DomainTagValue, ...parts: Uint8Array[]): Uint8Array {
  const chunks: Uint8Array[] = [textEncoder.encode(tag)];
  for (const p of parts) {
    chunks.push(encodeUvarint(p.length), p);
  }
  return sha256(concatBytes(...chunks));
}

// ---- RFC 6962 Merkle node hashing --------------------------------------------

/** RFC 6962 leaf-node prefix. */
export const MERKLE_LEAF_PREFIX = 0x00;
/** RFC 6962 internal-node prefix. */
export const MERKLE_NODE_PREFIX = 0x01;

/** RFC 6962 leaf hash: SHA256(0x00 || entry). */
export function hashLeaf(entry: Uint8Array): Uint8Array {
  return sha256(concatBytes(Uint8Array.of(MERKLE_LEAF_PREFIX), entry));
}

/** RFC 6962 internal-node hash: SHA256(0x01 || left || right). Children are fixed-width digests. */
export function hashNode(left: Uint8Array, right: Uint8Array): Uint8Array {
  return sha256(concatBytes(Uint8Array.of(MERKLE_NODE_PREFIX), left, right));
}

/** RFC 6962 empty-tree hash: SHA256(""). */
export const EMPTY_TREE_HASH: Uint8Array = sha256(new Uint8Array(0));
