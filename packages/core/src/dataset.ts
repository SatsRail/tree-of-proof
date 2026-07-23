/**
 * Published dataset schema + query resolver (appendix §10.3, over the §2a branch).
 *
 * The oracle publishes a plain-JSON dataset (the §1 availability layer): a
 * branch record (genesis + anchor list) and one file per anchored extension
 * ("day"). The verifier fetches it and answers a (public key, date, observation)
 * query. This module is the single source of truth for that schema and the
 * resolution logic, and it is PURE and browser-safe. The oracle CLI, the browser
 * verifier, and the tests all go through {@link resolveBranchQuery}.
 *
 * The resolver does not spot-check: it re-audits the whole chain (genesis proof
 * of possession, every link signature, every consistency proof) on every query.
 * At MVP scale that is cheap, and it is the honest default — "an agent in an
 * audit walks the chain". A broken chain is REJECTED even if the queried
 * observation itself matches: a branch that rewrote its history has fallen, and
 * §1 requires the falling to be visible.
 *
 * Verdicts:
 *   ABSENT   — no branch, foreign key, or no anchored extension for that date.
 *   REJECTED — the chain audit fails, the observation is not committed, or the
 *              anchor is for a different root (§1 "visible falling").
 *   PENDING  — committed, signed, chain intact, but the root's Bitcoin anchor
 *              has not confirmed yet.
 *   VERIFIED — committed, signed, chain intact, root confirmed on Bitcoin.
 */

import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { commit, type Fingerprint } from "./fingerprint.ts";
import {
  auditBranch,
  type BranchDay,
  type BranchEntry,
  type Genesis,
  type SummaryTuple,
} from "./branch.ts";
import { equalBytes } from "./encoding.ts";
import type { Context } from "./context.ts";
import type { VerifyResult } from "./verify.ts";

// ---- Published (JSON) schema ----------------------------------------------------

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

export interface PublishedSummaryTuple {
  root: string;
  block: number;
  valueSpent: string;
  leafCount: number;
}

export interface PublishedSelfDescription {
  category: string;
  schema: string;
  /** hex genesis hashes of peer branches. */
  peers: string[];
}

export interface PublishedIndexChild {
  genesisHash: string;
  label: string;
  latestRoot: string;
  anchorCount: number;
  leafCount: number;
  latestBlock: number;
}

export type PublishedEntry =
  | { kind: "fingerprint"; fingerprint: PublishedFingerprint }
  | { kind: "summary"; tuples: PublishedSummaryTuple[] }
  | { kind: "chainsig"; sig: string }
  | { kind: "selfdesc"; selfDescription: PublishedSelfDescription }
  | { kind: "index"; children: PublishedIndexChild[] };

export interface PublishedGenesis {
  version: string;
  category: string;
  pubkey: string;
  parentGenesisHash?: string;
  sig: string;
}

export interface PublishedAnchor {
  /** hex-encoded root (or genesis hash) the anchor is for. */
  root: string;
  /** base64-encoded proof bytes (an `.ots` file for the OTS adapter). */
  proof: string;
  upgraded: boolean;
  /** Cached resolution. The chain data is the authority; this is the cache. */
  resolved?: { status: "CONFIRMED" | "PENDING"; blockHeight?: number; blockTime?: number };
  /** True if produced by MockAnchor — not a real Bitcoin anchor. Label it. */
  mock?: boolean;
}

/** One anchor reference in the branch record (the §7 anchor sequence, cached). */
export interface PublishedAnchorRef {
  date: string;
  root: string;
  prevRoot: string;
  leafCount: number;
}

export interface PublishedBranch {
  version: string;
  category: string;
  genesis: PublishedGenesis;
  /** hex of genesisHash(genesis) — the branch's durable identifier. */
  genesisHash: string;
  /** Anchor receipt for the genesis inscription itself. */
  genesisAnchor: PublishedAnchor | null;
  anchors: PublishedAnchorRef[];
}

/** One anchored extension of the branch, as published under days/<date>/. */
export interface PublishedDay {
  version: string;
  category: string;
  date: string;
  pubkey: string;
  prevRoot: string;
  root: string;
  entries: PublishedEntry[];
}

/** The oracle's unsigned quick-navigation index (a cache, never an authority). */
export interface OracleIndex {
  version: string;
  category: string;
  pubkey: string;
  genesisHash: string;
  days: string[];
}

/**
 * The grove: a REGISTRY of branches — genesis hash (durable id) → URL (location)
 * — so readers can find branches at all under a discovery-blind anchoring
 * substrate like OpenTimestamps (see ADR 0003). It is a map, not the territory:
 * anyone can publish one, every entry is checkable (fetch the branch, recompute
 * its genesis hash, audit its chain), and nothing in the protocol trusts it.
 * "Maps still get made. There are always cartographers. But no cartographer
 * redraws the streets."
 */
export interface PublishedGrove {
  version: string;
  name: string;
  branches: {
    /** hex genesis hash — the branch's durable identifier. */
    genesisHash: string;
    /** Where the branch's dataset is served (absolute, or relative to the grove). */
    url: string;
    /** Convenience label; the branch's own signed self-description is the authority. */
    label: string;
  }[];
}

// ---- Hydration (JSON -> canonical types) -----------------------------------------

export function hydrateFingerprint(pf: PublishedFingerprint): Fingerprint {
  return {
    version: pf.version,
    context: pf.context,
    commitment: hexToBytes(pf.commitment),
    pubkey: hexToBytes(pf.pubkey),
    sig: hexToBytes(pf.sig),
  };
}

export function hydrateEntry(e: PublishedEntry): BranchEntry {
  switch (e.kind) {
    case "fingerprint":
      return { kind: "fingerprint", fingerprint: hydrateFingerprint(e.fingerprint) };
    case "summary":
      return {
        kind: "summary",
        tuples: e.tuples.map(
          (t): SummaryTuple => ({
            root: hexToBytes(t.root),
            block: t.block,
            valueSpent: t.valueSpent,
            leafCount: t.leafCount,
          }),
        ),
      };
    case "chainsig":
      return { kind: "chainsig", sig: hexToBytes(e.sig) };
    case "selfdesc":
      return {
        kind: "selfdesc",
        selfDescription: {
          category: e.selfDescription.category,
          schema: e.selfDescription.schema,
          peers: e.selfDescription.peers.map(hexToBytes),
        },
      };
    case "index":
      return {
        kind: "index",
        children: e.children.map((c) => ({
          genesisHash: hexToBytes(c.genesisHash),
          label: c.label,
          latestRoot: hexToBytes(c.latestRoot),
          anchorCount: c.anchorCount,
          leafCount: c.leafCount,
          latestBlock: c.latestBlock,
        })),
      };
  }
}

export function hydrateGenesis(g: PublishedGenesis): Genesis {
  return {
    version: g.version,
    category: g.category,
    pubkey: hexToBytes(g.pubkey),
    ...(g.parentGenesisHash ? { parentGenesisHash: hexToBytes(g.parentGenesisHash) } : {}),
    sig: hexToBytes(g.sig),
  };
}

export function hydrateDay(d: PublishedDay): BranchDay {
  return { date: d.date, entries: d.entries.map(hydrateEntry), root: hexToBytes(d.root) };
}

// ---- Serialization (canonical types -> JSON) --------------------------------------

export function publishFingerprint(fp: Fingerprint): PublishedFingerprint {
  return {
    version: fp.version,
    commitment: bytesToHex(fp.commitment),
    pubkey: bytesToHex(fp.pubkey),
    sig: bytesToHex(fp.sig),
    context: fp.context,
  };
}

export function publishEntry(e: BranchEntry): PublishedEntry {
  switch (e.kind) {
    case "fingerprint":
      return { kind: "fingerprint", fingerprint: publishFingerprint(e.fingerprint) };
    case "summary":
      return {
        kind: "summary",
        tuples: e.tuples.map((t) => ({
          root: bytesToHex(t.root),
          block: t.block,
          valueSpent: t.valueSpent,
          leafCount: t.leafCount,
        })),
      };
    case "chainsig":
      return { kind: "chainsig", sig: bytesToHex(e.sig) };
    case "selfdesc":
      return {
        kind: "selfdesc",
        selfDescription: {
          category: e.selfDescription.category,
          schema: e.selfDescription.schema,
          peers: e.selfDescription.peers.map(bytesToHex),
        },
      };
    case "index":
      return {
        kind: "index",
        children: e.children.map((c) => ({
          genesisHash: bytesToHex(c.genesisHash),
          label: c.label,
          latestRoot: bytesToHex(c.latestRoot),
          anchorCount: c.anchorCount,
          leafCount: c.leafCount,
          latestBlock: c.latestBlock,
        })),
      };
  }
}

export function publishGenesis(g: Genesis): PublishedGenesis {
  return {
    version: g.version,
    category: g.category,
    pubkey: bytesToHex(g.pubkey),
    ...(g.parentGenesisHash ? { parentGenesisHash: bytesToHex(g.parentGenesisHash) } : {}),
    sig: bytesToHex(g.sig),
  };
}

// ---- The query resolver (§10.3) ---------------------------------------------------

export interface BranchQuery {
  branch: PublishedBranch | null;
  /** ALL published days up to and including the query date, in chain order. */
  days: PublishedDay[];
  /** Anchor receipt for the query date's root, or null if none published. */
  anchor: PublishedAnchor | null;
  queryPubkeyHex: string;
  queryDate: string;
  observation: Uint8Array;
}

function res(
  status: VerifyResult["status"],
  reason: string,
  details: VerifyResult["details"] = {},
): VerifyResult {
  return { status, reason, details };
}

export function resolveBranchQuery(q: BranchQuery): VerifyResult {
  const { branch, days, anchor, queryPubkeyHex, queryDate, observation } = q;

  if (branch === null) return res("ABSENT", "no branch published at this location");
  if (branch.genesis.pubkey !== queryPubkeyHex) {
    return res("ABSENT", "no branch under the queried public key");
  }

  const day = days.find((d) => d.date === queryDate);
  if (!day) return res("ABSENT", "no anchored extension for the queried date");

  const auditDays = days.filter((d) => d.date <= queryDate);

  // Walk the whole chain back to the genesis (§2a identity + §7 content).
  const audit = auditBranch(hydrateGenesis(branch.genesis), auditDays.map(hydrateDay));
  if (!audit.ok) {
    return res("REJECTED", `branch chain is broken: ${audit.failures[0] ?? "audit failed"}`, {
      linksVerified: audit.linksVerified,
    });
  }

  // Locate the observation among the day's fingerprints (§3 hash validity).
  let match: Fingerprint | null = null;
  for (const e of day.entries) {
    if (e.kind !== "fingerprint") continue;
    const fp = hydrateFingerprint(e.fingerprint);
    if (equalBytes(commit(observation, fp.context), fp.commitment)) {
      match = fp;
      break;
    }
  }
  const base = { root: day.root, linksVerified: audit.linksVerified };
  if (!match) {
    return res("REJECTED", "observation is not committed under this key/date (hash invalid)", base);
  }
  const details = { ...base, commitment: bytesToHex(match.commitment) };

  // The anchor must exist, be for THIS root, and be confirmed on Bitcoin.
  if (anchor === null || !anchor.resolved) {
    return res("PENDING", "observation checks out but no anchor resolution is published yet", details);
  }
  if (anchor.root !== day.root) {
    return res("REJECTED", "anchor is for a different root", details);
  }
  if (anchor.resolved.status !== "CONFIRMED") {
    return res("PENDING", "observation checks out but the anchor has not confirmed on Bitcoin yet", details);
  }

  return res("VERIFIED", "observation is signed, chained to the genesis, and anchored", {
    ...details,
    ...(anchor.resolved.blockHeight !== undefined ? { blockHeight: anchor.resolved.blockHeight } : {}),
    ...(anchor.resolved.blockTime !== undefined ? { blockTime: anchor.resolved.blockTime } : {}),
  });
}
