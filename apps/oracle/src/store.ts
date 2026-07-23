/**
 * Dataset store — the oracle's on-disk layout and its published form (§1 availability).
 *
 * Layout under a data directory:
 *   key.json                       { secretKey: hex }   (the oracle's key; keep private in real use)
 *   index.json                     OracleIndex
 *   pending.json                   observations created but not yet anchored
 *   days/<date>/collection.json    PublishedCollection (the committed leaves + signed root)
 *   days/<date>/anchor.json        PublishedAnchor (proof + cached resolution)
 *   days/<date>/observations.json  the datums, base64 (availability copy, off-chain by design)
 *
 * The days/ tree is exactly what a static host serves and the verifier fetches.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  bytesToHex,
  hexToBytes,
  bytesToBase64,
  base64ToBytes,
  encodeContext,
  type Context,
  type Fingerprint,
  type PublishedCollection,
  type PublishedFingerprint,
  type PublishedAnchor,
  type OracleIndex,
} from "@top/core";

export interface PendingObservation {
  /** Base64 of the raw observation bytes (the off-chain datum). */
  datumB64: string;
  /** The signed fingerprint over that datum (§2 — the observer signs at observe time). */
  fingerprint: PublishedFingerprint;
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

// ---- key ----

export function keyPath(dir: string): string {
  return join(dir, "key.json");
}

export function loadSecretKey(dir: string): Uint8Array | null {
  const rec = readJson<{ secretKey: string }>(keyPath(dir));
  return rec ? hexToBytes(rec.secretKey) : null;
}

export function saveSecretKey(dir: string, secretKey: Uint8Array): void {
  writeJson(keyPath(dir), { secretKey: bytesToHex(secretKey) });
}

// ---- pending ----

export function loadPending(dir: string): PendingObservation[] {
  return readJson<PendingObservation[]>(join(dir, "pending.json")) ?? [];
}

export function savePending(dir: string, pending: PendingObservation[]): void {
  writeJson(join(dir, "pending.json"), pending);
}

export function appendPending(dir: string, datum: Uint8Array, fingerprint: PublishedFingerprint): void {
  const pending = loadPending(dir);
  pending.push({ datumB64: bytesToBase64(datum), fingerprint });
  savePending(dir, pending);
}

export function clearPending(dir: string): void {
  savePending(dir, []);
}

// ---- serialization helpers ----

export function toPublishedFingerprint(fp: Fingerprint): PublishedFingerprint {
  return {
    version: fp.version,
    commitment: bytesToHex(fp.commitment),
    pubkey: bytesToHex(fp.pubkey),
    sig: bytesToHex(fp.sig),
    context: fp.context,
  };
}

// ---- index ----

export function loadIndex(dir: string): OracleIndex | null {
  return readJson<OracleIndex>(join(dir, "index.json"));
}

export function saveIndex(dir: string, index: OracleIndex): void {
  writeJson(join(dir, "index.json"), index);
}

// ---- days ----

export function loadCollection(dir: string, date: string): PublishedCollection | null {
  return readJson<PublishedCollection>(join(dir, "days", date, "collection.json"));
}

export function loadAnchor(dir: string, date: string): PublishedAnchor | null {
  return readJson<PublishedAnchor>(join(dir, "days", date, "anchor.json"));
}

export function loadObservations(dir: string, date: string): { datumB64: string }[] {
  return readJson<{ datumB64: string }[]>(join(dir, "days", date, "observations.json")) ?? [];
}

export function writeDay(
  dir: string,
  date: string,
  collection: PublishedCollection,
  anchor: PublishedAnchor,
  pending: PendingObservation[],
): void {
  const base = join(dir, "days", date);
  writeJson(join(base, "collection.json"), collection);
  writeJson(join(base, "anchor.json"), anchor);
  // Availability copy of the datums, in leaf order.
  writeJson(
    join(base, "observations.json"),
    pending.map((p) => ({ datumB64: p.datumB64 })),
  );
}

export { bytesToBase64, base64ToBytes, encodeContext };
