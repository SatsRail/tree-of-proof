/**
 * Dataset store — the oracle's on-disk layout and its published form (§1 availability).
 *
 * Layout under a data directory:
 *   key.json                       { secretKey: hex }  (PRIVATE — gitignored; back it up)
 *   pending.json                   observations signed but not yet anchored (PRIVATE, operational)
 *   index.json                     OracleIndex — unsigned quick-nav cache
 *   branch.json                    PublishedBranch — genesis + anchor list (+ genesis anchor proof)
 *   days/<date>/collection.json    PublishedDay — the extension's entries + roots
 *   days/<date>/anchor.json        PublishedAnchor — .ots proof + cached resolution
 *   days/<date>/observations.json  the raw datums, base64 (availability copy, off-chain by design)
 *
 * index.json, branch.json and days/ are exactly what a static host serves and the
 * verifier fetches. The chain data is the authority; index.json is a cache.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  bytesToHex,
  hexToBytes,
  bytesToBase64,
  type PublishedFingerprint,
  type PublishedSelfDescription,
  type PublishedIndexChild,
  type PublishedAnchor,
  type PublishedBranch,
  type PublishedDay,
  type OracleIndex,
} from "@top/core";

/** Everything queued for the next anchor, in queue order. */
export type PendingEntry =
  | {
      type: "observation";
      /** Base64 of the raw observation bytes (the off-chain datum). */
      datumB64: string;
      /** The signed fingerprint over that datum (§2 — the observer signs at observe time). */
      fingerprint: PublishedFingerprint;
    }
  | { type: "selfdesc"; selfDescription: PublishedSelfDescription }
  | { type: "index"; children: PublishedIndexChild[] };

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

export function loadPending(dir: string): PendingEntry[] {
  return readJson<PendingEntry[]>(join(dir, "pending.json")) ?? [];
}

export function savePending(dir: string, pending: PendingEntry[]): void {
  writeJson(join(dir, "pending.json"), pending);
}

export function appendPending(dir: string, entry: PendingEntry): void {
  const pending = loadPending(dir);
  pending.push(entry);
  savePending(dir, pending);
}

export function queueObservation(
  dir: string,
  datum: Uint8Array,
  fingerprint: PublishedFingerprint,
): void {
  appendPending(dir, { type: "observation", datumB64: bytesToBase64(datum), fingerprint });
}

export function clearPending(dir: string): void {
  savePending(dir, []);
}

// ---- index (cache) ----

export function loadIndex(dir: string): OracleIndex | null {
  return readJson<OracleIndex>(join(dir, "index.json"));
}

export function saveIndex(dir: string, index: OracleIndex): void {
  writeJson(join(dir, "index.json"), index);
}

// ---- branch (genesis + anchors) ----

export function loadBranch(dir: string): PublishedBranch | null {
  return readJson<PublishedBranch>(join(dir, "branch.json"));
}

export function saveBranch(dir: string, branch: PublishedBranch): void {
  writeJson(join(dir, "branch.json"), branch);
}

// ---- days ----

export function loadDay(dir: string, date: string): PublishedDay | null {
  return readJson<PublishedDay>(join(dir, "days", date, "collection.json"));
}

export function loadAnchor(dir: string, date: string): PublishedAnchor | null {
  return readJson<PublishedAnchor>(join(dir, "days", date, "anchor.json"));
}

export function saveAnchor(dir: string, date: string, anchor: PublishedAnchor): void {
  writeJson(join(dir, "days", date, "anchor.json"), anchor);
}

export function loadObservations(dir: string, date: string): { datumB64: string }[] {
  return readJson<{ datumB64: string }[]>(join(dir, "days", date, "observations.json")) ?? [];
}

/** All published days in chain order (per the index's day list). */
export function loadAllDays(dir: string): PublishedDay[] {
  const index = loadIndex(dir);
  if (!index) return [];
  const days: PublishedDay[] = [];
  for (const date of index.days) {
    const d = loadDay(dir, date);
    if (d) days.push(d);
  }
  return days;
}

export function writeDay(
  dir: string,
  date: string,
  day: PublishedDay,
  anchor: PublishedAnchor,
  datums: { datumB64: string }[],
): void {
  const base = join(dir, "days", date);
  writeJson(join(base, "collection.json"), day);
  writeJson(join(base, "anchor.json"), anchor);
  // Availability copy of the datums, in leaf order (§1).
  writeJson(join(base, "observations.json"), datums);
}
