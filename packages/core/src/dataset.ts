/**
 * Published dataset schema + query resolver (appendix §10.3).
 *
 * The oracle publishes a plain-JSON dataset (the availability layer, §1). The
 * verifier reads it and answers a (public key, date, observation) query. This
 * module is the single source of truth for that schema and the resolution logic,
 * and it is PURE and browser-safe: it operates on already-parsed objects and byte
 * arrays and returns a {@link VerifyResult}. The oracle, the verifier, and the
 * tests all go through {@link resolveDatasetQuery}.
 *
 * Verdicts:
 *   ABSENT   — no collection published for this (key, date). Nothing can be inferred.
 *   REJECTED — a collection exists but the observation is not committed in it,
 *              or the published leaves do not reproduce the published root, or a
 *              signature / anchor check fails (§1 "visible falling").
 *   PENDING  — the observation is committed and signed, but the root's anchor has
 *              not confirmed on Bitcoin yet.
 *   VERIFIED — committed, signed, included in a root confirmed on Bitcoin.
 */

import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { equalBytes } from "./encoding.ts";
import { commit, type Fingerprint } from "./fingerprint.ts";
import { encodeLeaf } from "./collection.ts";
import { merkleRoot, inclusionProof } from "./merkle.ts";
import { verifyObservation, type VerifyResult, type LeafRecord } from "./verify.ts";
import type { Context } from "./context.ts";
import type { ResolvedAnchor } from "./anchor.ts";

export interface PublishedFingerprint {
  version: string;
  /** hex-encoded 32-byte commitment. */
  commitment: string;
  /** hex-encoded 32-byte x-only public key. */
  pubkey: string;
  /** hex-encoded 64-byte BIP340 signature. */
  sig: string;
  context: Context;
}

export interface PublishedCollection {
  version: string;
  category: string;
  date: string;
  /** hex-encoded oracle public key that signed the root. */
  pubkey: string;
  /** hex-encoded Merkle root. */
  root: string;
  /** hex-encoded collection-root signature. */
  sig: string;
  /** Leaf fingerprints in tree order. */
  leaves: PublishedFingerprint[];
}

export interface PublishedAnchor {
  /** hex-encoded root the anchor is for. */
  root: string;
  /** base64-encoded proof bytes (an `.ots` file for the OTS adapter). */
  proof: string;
  upgraded: boolean;
  /** Cached resolution (offline/demo). Absent means "re-resolve live". */
  resolved?: { status: "CONFIRMED" | "PENDING"; blockHeight?: number; blockTime?: number };
  /** True if produced by MockAnchor — not a real Bitcoin anchor. Label it. */
  mock?: boolean;
}

export interface OracleIndex {
  version: string;
  category: string;
  /** hex-encoded oracle public key. */
  pubkey: string;
  /** Published calendar days, e.g. ["2026-07-22"]. */
  days: string[];
}

export function hydrateFingerprint(pf: PublishedFingerprint): Fingerprint {
  return {
    version: pf.version,
    context: pf.context,
    commitment: hexToBytes(pf.commitment),
    pubkey: hexToBytes(pf.pubkey),
    sig: hexToBytes(pf.sig),
  };
}

export interface DatasetQuery {
  collection: PublishedCollection | null;
  anchor: PublishedAnchor | null;
  queryPubkeyHex: string;
  queryDate: string;
  observation: Uint8Array;
}

function reject(reason: string): VerifyResult {
  return { status: "REJECTED", reason, details: {} };
}

export function resolveDatasetQuery(q: DatasetQuery): VerifyResult {
  const { collection, anchor, queryPubkeyHex, queryDate, observation } = q;

  if (collection === null) {
    return { status: "ABSENT", reason: "no collection published for this public key and date", details: {} };
  }

  const fps = collection.leaves.map(hydrateFingerprint);
  const leaves = fps.map(encodeLeaf);

  // Integrity: the published leaves must actually reproduce the published root.
  const recomputedRoot = merkleRoot(leaves);
  if (bytesToHex(recomputedRoot) !== collection.root) {
    return reject("published leaves do not reproduce the published collection root");
  }

  // Find the leaf whose commitment matches the supplied observation under its context.
  let matchIndex = -1;
  for (let i = 0; i < fps.length; i++) {
    const fp = fps[i]!;
    if (equalBytes(commit(observation, fp.context), fp.commitment)) {
      matchIndex = i;
      break;
    }
  }
  if (matchIndex === -1) {
    return reject("observation is not committed under this key/date (hash invalid)");
  }

  const record: LeafRecord = {
    fingerprint: fps[matchIndex]!,
    inclusionProof: inclusionProof(leaves, matchIndex),
    collection: {
      category: collection.category,
      date: collection.date,
      root: hexToBytes(collection.root),
      sig: hexToBytes(collection.sig),
      pubkey: hexToBytes(collection.pubkey),
    },
  };

  let resolvedAnchor: ResolvedAnchor | null = null;
  if (anchor?.resolved) {
    resolvedAnchor = {
      root: hexToBytes(anchor.root),
      status: anchor.resolved.status,
      ...(anchor.resolved.blockHeight !== undefined ? { blockHeight: anchor.resolved.blockHeight } : {}),
      ...(anchor.resolved.blockTime !== undefined ? { blockTime: anchor.resolved.blockTime } : {}),
    };
  }

  return verifyObservation({
    queryPubkey: hexToBytes(queryPubkeyHex),
    queryDate,
    datum: observation,
    record,
    anchor: resolvedAnchor,
  });
}
