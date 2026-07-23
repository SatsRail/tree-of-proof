/**
 * Oracle logic (appendix §10.1–2).
 *
 * observe(): sign an observation now (§2 — the observer signs at observe time) and
 * queue it. anchorDay(): batch the day's queued observations into a Merkle tree,
 * sign the root (§4), anchor the root via the injected AnchorProvider, and publish
 * the dataset (§1 availability). The provider is the only thing that touches the
 * network; swap MockAnchor for OpenTimestampsAnchor to go from an offline demo to a
 * real Bitcoin anchor.
 */

import {
  createFingerprint,
  buildCollection,
  makeContext,
  publicKey,
  hydrateFingerprint,
  bytesToHex,
  bytesToBase64,
  PROTOCOL_VERSION,
  type Fingerprint,
  type PublishedCollection,
  type PublishedAnchor,
  type OracleIndex,
} from "@top/core";
import { isMockReceipt, type AnchorProvider } from "@top/anchor-ots";
import * as store from "./store.ts";

export function initOracle(dir: string, secretKey: Uint8Array, category: string): OracleIndex {
  store.saveSecretKey(dir, secretKey);
  const index: OracleIndex = {
    version: PROTOCOL_VERSION,
    category,
    pubkey: bytesToHex(publicKey(secretKey)),
    days: [],
  };
  store.saveIndex(dir, index);
  store.clearPending(dir);
  return index;
}

export function observe(dir: string, datum: Uint8Array, timestamp: number): Fingerprint {
  const index = store.loadIndex(dir);
  if (!index) throw new Error("oracle not initialized (run `init` first)");
  const sk = store.loadSecretKey(dir);
  if (!sk) throw new Error("oracle key missing");
  const ctx = makeContext(index.category, timestamp);
  const fp = createFingerprint(datum, ctx, sk);
  store.appendPending(dir, datum, store.toPublishedFingerprint(fp));
  return fp;
}

export interface AnchorResult {
  collection: PublishedCollection;
  anchor: PublishedAnchor;
}

export async function anchorDay(
  dir: string,
  date: string,
  provider: AnchorProvider,
): Promise<AnchorResult> {
  const index = store.loadIndex(dir);
  if (!index) throw new Error("oracle not initialized");
  const sk = store.loadSecretKey(dir);
  if (!sk) throw new Error("oracle key missing");

  const pending = store.loadPending(dir);
  if (pending.length === 0) throw new Error("no pending observations to anchor");

  const fps: Fingerprint[] = pending.map((p) => hydrateFingerprint(p.fingerprint));
  const collection = buildCollection(fps, index.category, date, sk);

  const publishedCollection: PublishedCollection = {
    version: collection.version,
    category: index.category,
    date,
    pubkey: bytesToHex(collection.pubkey),
    root: bytesToHex(collection.root),
    sig: bytesToHex(collection.sig),
    leaves: pending.map((p) => p.fingerprint),
  };

  const receipt = await provider.stamp(collection.root);
  const resolved = await provider.resolve(collection.root, receipt);

  const publishedAnchor: PublishedAnchor = {
    root: bytesToHex(collection.root),
    proof: bytesToBase64(receipt.proof),
    upgraded: receipt.upgraded,
    resolved: {
      status: resolved.status,
      ...(resolved.blockHeight !== undefined ? { blockHeight: resolved.blockHeight } : {}),
      ...(resolved.blockTime !== undefined ? { blockTime: resolved.blockTime } : {}),
    },
    mock: isMockReceipt(receipt),
  };

  store.writeDay(dir, date, publishedCollection, publishedAnchor, pending);
  if (!index.days.includes(date)) {
    index.days.push(date);
    index.days.sort();
    store.saveIndex(dir, index);
  }
  store.clearPending(dir);

  return { collection: publishedCollection, anchor: publishedAnchor };
}
