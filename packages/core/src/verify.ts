/**
 * End-to-end verification (appendix §10.3).
 *
 * "A public verifier. A static page that takes the public key, a date, and an
 * observation, and returns VERIFIED / REJECTED / ABSENT. No UI. No login. No
 * admin. Just the check."
 *
 * This is the pure decision procedure the static page and the oracle both call.
 * It runs the whole chain end to end (appendix §2 verification recipe): recompute
 * the commitment from the supplied observation, check the signature, prove Merkle
 * inclusion into the signed collection root, check the oracle's root signature, and
 * confirm the root is anchored on Bitcoin.
 *
 * Result vocabulary reconciles §7 (ANCHORED/PENDING/ABSENT) with §10
 * (VERIFIED/REJECTED/ABSENT):
 *   VERIFIED  — observation matches, signature valid, included in a root confirmed on Bitcoin.
 *   REJECTED  — a leaf exists but the observation/signature/inclusion/anchor fails (§1 "visible falling").
 *   ABSENT    — no leaf for (public key, date); nothing can be inferred.
 *   PENDING   — everything checks out but the anchor has not confirmed yet (OTS lag).
 */

import { bytesToHex } from "@noble/hashes/utils.js";
import { equalBytes } from "./encoding.ts";
import { commit, verifyFingerprintSignature, type Fingerprint } from "./fingerprint.ts";
import { encodeLeaf, verifyCollectionSignature } from "./collection.ts";
import { verifyInclusion, type InclusionProof } from "./merkle.ts";
import { type ResolvedAnchor } from "./anchor.ts";

export type VerifyStatus = "VERIFIED" | "REJECTED" | "ABSENT" | "PENDING";

/** The oracle's published record for one observation under one collection. */
export interface LeafRecord {
  fingerprint: Fingerprint;
  inclusionProof: InclusionProof;
  collection: {
    category: string;
    date: string;
    root: Uint8Array;
    sig: Uint8Array;
    /** Oracle key that signed the collection root (32-byte x-only). */
    pubkey: Uint8Array;
  };
}

export interface VerifyInput {
  /** The public key the reader is asking about (32-byte x-only). */
  queryPubkey: Uint8Array;
  /** The calendar day the reader is asking about, e.g. "2026-07-22". */
  queryDate: string;
  /** The observation bytes the reader is checking. */
  datum: Uint8Array;
  /** The oracle's published record for (queryPubkey, queryDate), or null if none exists. */
  record: LeafRecord | null;
  /** Anchor resolution for record.collection.root, or null if the root is not anchored yet. */
  anchor: ResolvedAnchor | null;
}

export interface VerifyResult {
  status: VerifyStatus;
  reason: string;
  details: {
    commitment?: string;
    root?: string;
    blockHeight?: number;
    blockTime?: number;
  };
}

function result(status: VerifyStatus, reason: string, details: VerifyResult["details"] = {}): VerifyResult {
  return { status, reason, details };
}

export function verifyObservation(input: VerifyInput): VerifyResult {
  const { queryPubkey, queryDate, datum, record, anchor } = input;

  // ABSENT — no leaf published for this (key, date).
  if (record === null) {
    return result("ABSENT", "no leaf published for this public key and date");
  }

  const { fingerprint: fp, inclusionProof, collection } = record;

  // The record must actually be about the queried key and day.
  if (!equalBytes(fp.pubkey, queryPubkey)) {
    return result("ABSENT", "no observation under the queried public key");
  }
  if (collection.date !== queryDate) {
    return result("ABSENT", "no collection for the queried date");
  }

  // Hash validity (§3 hv): does the supplied observation still match the commitment?
  const recomputed = commit(datum, fp.context);
  const commitmentHex = bytesToHex(fp.commitment);
  if (!equalBytes(recomputed, fp.commitment)) {
    return result("REJECTED", "observation does not match the on-chain commitment (hash invalid)", {
      commitment: commitmentHex,
    });
  }

  // Signature: an identifiable key stood behind the observation (§2 The Fingerprint).
  if (!verifyFingerprintSignature(fp)) {
    return result("REJECTED", "fingerprint signature is invalid", { commitment: commitmentHex });
  }

  // Merkle inclusion: the leaf is in the signed collection root (§4).
  const leafBytes = encodeLeaf(fp);
  const rootHex = bytesToHex(collection.root);
  if (!verifyInclusion(leafBytes, inclusionProof, collection.root)) {
    return result("REJECTED", "leaf is not included in the collection root", {
      commitment: commitmentHex,
      root: rootHex,
    });
  }

  // Oracle signed the collection root.
  if (
    !verifyCollectionSignature({
      version: fp.version,
      category: collection.category,
      date: collection.date,
      pubkey: collection.pubkey,
      leaves: [],
      root: collection.root,
      sig: collection.sig,
    })
  ) {
    return result("REJECTED", "collection root signature is invalid", {
      commitment: commitmentHex,
      root: rootHex,
    });
  }

  // Anchor: the root must be anchored on Bitcoin, and the anchor must be for THIS root.
  if (anchor === null || anchor.status !== "CONFIRMED") {
    return result("PENDING", "observation checks out but the anchor has not confirmed on Bitcoin yet", {
      commitment: commitmentHex,
      root: rootHex,
    });
  }
  if (!equalBytes(anchor.root, collection.root)) {
    return result("REJECTED", "anchor is for a different root", {
      commitment: commitmentHex,
      root: rootHex,
    });
  }

  return result("VERIFIED", "observation is signed, anchored, and unbroken", {
    commitment: commitmentHex,
    root: rootHex,
    ...(anchor.blockHeight !== undefined ? { blockHeight: anchor.blockHeight } : {}),
    ...(anchor.blockTime !== undefined ? { blockTime: anchor.blockTime } : {}),
  });
}
