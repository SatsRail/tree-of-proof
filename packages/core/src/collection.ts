/**
 * Collections (appendix §4) — the MVP daily signed root.
 *
 * "An oracle producing many observations in a window hashes them into a tree,
 * signs the root, and inscribes the signed root. One transaction. The full set
 * is anchored. Each individual observation is verifiable against the root with a
 * logarithmic proof."
 *
 * This module builds the day's Merkle tree over canonical fingerprint leaves and
 * signs the root. It is the §4 "sign the root" construction. The full §2a chained
 * branch (R_pre_n / sig_n-rightmost / backward-linked roots) is a Phase-2 layer in
 * branch.ts; a collection is a single signed root with no back-link.
 */

import { schnorr } from "@noble/curves/secp256k1.js";
import { H, DomainTag, PROTOCOL_VERSION } from "./hash.ts";
import { ByteWriter, ByteReader, utf8ToBytes } from "./encoding.ts";
import { merkleRoot, inclusionProof, type InclusionProof } from "./merkle.ts";
import { type Fingerprint } from "./fingerprint.ts";
import { encodeContext, decodeContext } from "./context.ts";

/** Canonical byte record for a fingerprint as it sits in a collection's Merkle tree. */
export function encodeLeaf(fp: Fingerprint): Uint8Array {
  return new ByteWriter()
    .string(fp.version)
    .bytes(fp.commitment)
    .bytes(fp.pubkey)
    .bytes(fp.sig)
    .bytes(encodeContext(fp.context))
    .finish();
}

export function decodeLeaf(bytes: Uint8Array): Fingerprint {
  const r = new ByteReader(bytes);
  const version = r.string();
  const commitment = r.bytes();
  const pubkey = r.bytes();
  const sig = r.bytes();
  const context = decodeContext(r.bytes());
  return { version, context, commitment, pubkey, sig };
}

export interface Collection {
  version: string;
  category: string;
  /** ISO calendar day, e.g. "2026-07-22". */
  date: string;
  /** Oracle public key that signed the root (32-byte x-only). */
  pubkey: Uint8Array;
  /** Canonical leaf byte-records, in tree order. */
  leaves: Uint8Array[];
  /** merkleRoot(leaves). */
  root: Uint8Array;
  /** Schnorr signature over the collection signing hash. */
  sig: Uint8Array;
}

/** The message the oracle signs to attest a collection root. */
export function collectionSigningHash(
  root: Uint8Array,
  category: string,
  date: string,
  pubkey: Uint8Array,
): Uint8Array {
  return H(DomainTag.Collection, root, utf8ToBytes(category), utf8ToBytes(date), pubkey);
}

/** Build and sign a collection from a day's fingerprints. */
export function buildCollection(
  fingerprints: Fingerprint[],
  category: string,
  date: string,
  secretKey: Uint8Array,
  auxRand?: Uint8Array,
): Collection {
  if (fingerprints.length === 0) throw new Error("buildCollection: at least one fingerprint required");
  const leaves = fingerprints.map(encodeLeaf);
  const root = merkleRoot(leaves);
  const pubkey = schnorr.getPublicKey(secretKey);
  const msg = collectionSigningHash(root, category, date, pubkey);
  const sig = auxRand ? schnorr.sign(msg, secretKey, auxRand) : schnorr.sign(msg, secretKey);
  return { version: PROTOCOL_VERSION, category, date, pubkey, leaves, root, sig };
}

/** Verify the oracle's signature over the collection root. */
export function verifyCollectionSignature(c: Collection): boolean {
  return schnorr.verify(c.sig, collectionSigningHash(c.root, c.category, c.date, c.pubkey), c.pubkey);
}

/** Inclusion proof for the leaf at `index` within a collection. */
export function leafInclusionProof(c: Collection, index: number): InclusionProof {
  return inclusionProof(c.leaves, index);
}
