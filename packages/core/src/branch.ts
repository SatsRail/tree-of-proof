/**
 * The branch (appendix §2a) and its self-index (§7).
 *
 * A branch is ONE append-only log of leaf entries, re-anchored as it grows.
 * Identity continuity and content continuity are enforced by two independent
 * mechanisms, exactly as the appendix separates them:
 *
 *  - §2a identity: each anchored root is bound to its predecessor by a signature.
 *      R_pre_n = MerkleRoot(intended_leaves)
 *      sig_n   = Sign(privkey, H(BranchRoot, R_pre_n, R_{n-1}, pubkey))
 *      R_n     = MerkleRoot(intended_leaves + {sig_n})   // sig_n rightmost, canonical
 *    The chain terminates at the genesis, which is "the only root that does not
 *    point backward in its own history".
 *
 *  - §7 content: because the log only ever appends, R_{n-1}'s tree is a prefix of
 *    R_n's, and an RFC 6962 consistency proof makes append-only mechanically
 *    enforceable. An operator who quietly drops or rewrites an old leaf breaks
 *    BOTH the consistency proof and every later link signature.
 *
 * The §7 summary leaf — tuples of (root, block, value_spent, leaf_count) for every
 * past anchor — is an ordinary leaf in the log: "a leaf whose content is the
 * branch's own index of itself". A lie in it is mechanically detectable because
 * the underlying chain data is always the authority.
 *
 * Leaf entries carry a one-byte type discriminant so no entry of one kind can be
 * parsed as another (the same discipline as the protocol's domain tags).
 */

import { schnorr } from "@noble/curves/secp256k1.js";
import { H, DomainTag, PROTOCOL_VERSION } from "./hash.ts";
import { ByteWriter, equalBytes } from "./encoding.ts";
import { merkleRoot } from "./merkle.ts";
import { consistencyProof, verifyConsistency } from "./consistency.ts";
import { encodeContext } from "./context.ts";
import { verifyFingerprintSignature, type Fingerprint } from "./fingerprint.ts";

// ---- Genesis (§2a) -------------------------------------------------------------

export interface Genesis {
  version: string;
  category: string;
  /** 32-byte x-only branch public key. */
  pubkey: Uint8Array;
  /** Genesis hash of the parent branch, where this branch declares itself a child. */
  parentGenesisHash?: Uint8Array;
  /** Proof of possession: BIP340 signature over the genesis signing hash. */
  sig: Uint8Array;
}

/** Canonical bytes of everything the genesis signature covers. */
export function encodeGenesisPayload(g: Omit<Genesis, "sig">): Uint8Array {
  const w = new ByteWriter().string(g.version).string(g.category).bytes(g.pubkey);
  if (g.parentGenesisHash) w.byte(1).bytes(g.parentGenesisHash);
  else w.byte(0);
  return w.finish();
}

/** The hash the genesis key signs (proof of possession). */
export function genesisSigningHash(g: Omit<Genesis, "sig">): Uint8Array {
  return H(DomainTag.Genesis, encodeGenesisPayload(g));
}

/**
 * The branch's durable identifier: the hash of the full inscribed genesis
 * (payload + signature). Children reference their parent by this value, and the
 * first chain link points back to it.
 */
export function genesisHash(g: Genesis): Uint8Array {
  return H(DomainTag.Genesis, encodeGenesisPayload(g), g.sig);
}

export function createGenesis(
  category: string,
  secretKey: Uint8Array,
  parentGenesisHash?: Uint8Array,
  auxRand?: Uint8Array,
): Genesis {
  const base: Omit<Genesis, "sig"> = {
    version: PROTOCOL_VERSION,
    category,
    pubkey: schnorr.getPublicKey(secretKey),
    ...(parentGenesisHash ? { parentGenesisHash } : {}),
  };
  const msg = genesisSigningHash(base);
  const sig = auxRand ? schnorr.sign(msg, secretKey, auxRand) : schnorr.sign(msg, secretKey);
  return { ...base, sig };
}

export function verifyGenesis(g: Genesis): boolean {
  return schnorr.verify(g.sig, genesisSigningHash(g), g.pubkey);
}

// ---- Leaf entries --------------------------------------------------------------

/** One-byte entry-type discriminants (first byte of every canonical entry). */
export const EntryKind = {
  Fingerprint: 0x01,
  ChainSig: 0x02,
  Summary: 0x03,
  SelfDesc: 0x04,
  Index: 0x05,
} as const;

export interface SummaryTuple {
  /** The anchored root the tuple describes. */
  root: Uint8Array;
  /** Bitcoin block height of the anchor; 0 when not yet confirmed at summary time. */
  block: number;
  /** The inscriber's sacrifice: decimal sats, or "aggregated (OTS)" (see docs/protocol/anchoring.md). */
  valueSpent: string;
  /** Total leaf count of the log as of that anchor. */
  leafCount: number;
}

/** §2b self-description: "a category label declaring what the branch is of, a
 * schema declaring the structure leaves are expected to carry, and optional
 * cross-references to peer branches". The authority a parent's index is checked
 * against. */
export interface SelfDescription {
  category: string;
  schema: string;
  /** Genesis hashes of peer branches the operator considers related. */
  peers: Uint8Array[];
}

/** §2b index entry: one child in a parent's catalog. The child is referenced by
 * its durable id (genesis hash); location (URL) is the grove's job, not the
 * chain's. `label` is COPIED from the child's self-description — a cache the
 * child's own signed self-description can contradict. */
export interface IndexChild {
  genesisHash: Uint8Array;
  label: string;
  latestRoot: Uint8Array;
  anchorCount: number;
  leafCount: number;
  /** Bitcoin block of the child's latest confirmed anchor; 0 while pending. */
  latestBlock: number;
}

export type BranchEntry =
  | { kind: "fingerprint"; fingerprint: Fingerprint }
  | { kind: "summary"; tuples: SummaryTuple[] }
  | { kind: "chainsig"; sig: Uint8Array }
  | { kind: "selfdesc"; selfDescription: SelfDescription }
  | { kind: "index"; children: IndexChild[] };

/** Canonical bytes for a fingerprint entry as it sits in the branch log. */
export function encodeFingerprintLeaf(fp: Fingerprint): Uint8Array {
  return new ByteWriter()
    .byte(EntryKind.Fingerprint)
    .string(fp.version)
    .bytes(fp.commitment)
    .bytes(fp.pubkey)
    .bytes(fp.sig)
    .bytes(encodeContext(fp.context))
    .finish();
}

/** Canonical bytes for the §7 summary leaf. */
export function encodeSummaryLeaf(tuples: SummaryTuple[]): Uint8Array {
  const w = new ByteWriter().byte(EntryKind.Summary).uint(tuples.length);
  for (const t of tuples) {
    w.bytes(t.root).uint(t.block).string(t.valueSpent).uint(t.leafCount);
  }
  return w.finish();
}

/** Canonical bytes for the rightmost chain-link signature leaf. */
export function encodeChainSigLeaf(sig: Uint8Array): Uint8Array {
  return new ByteWriter().byte(EntryKind.ChainSig).bytes(sig).finish();
}

/** Canonical bytes for the §2b self-description leaf. */
export function encodeSelfDescLeaf(sd: SelfDescription): Uint8Array {
  const w = new ByteWriter()
    .byte(EntryKind.SelfDesc)
    .string(PROTOCOL_VERSION)
    .string(sd.category)
    .string(sd.schema)
    .uint(sd.peers.length);
  for (const p of sd.peers) w.bytes(p);
  return w.finish();
}

/** Canonical bytes for the §2b index leaf (a parent's catalog of its children). */
export function encodeIndexLeaf(children: IndexChild[]): Uint8Array {
  const w = new ByteWriter().byte(EntryKind.Index).string(PROTOCOL_VERSION).uint(children.length);
  for (const c of children) {
    w.bytes(c.genesisHash)
      .string(c.label)
      .bytes(c.latestRoot)
      .uint(c.anchorCount)
      .uint(c.leafCount)
      .uint(c.latestBlock);
  }
  return w.finish();
}

export function encodeEntry(e: BranchEntry): Uint8Array {
  switch (e.kind) {
    case "fingerprint":
      return encodeFingerprintLeaf(e.fingerprint);
    case "summary":
      return encodeSummaryLeaf(e.tuples);
    case "chainsig":
      return encodeChainSigLeaf(e.sig);
    case "selfdesc":
      return encodeSelfDescLeaf(e.selfDescription);
    case "index":
      return encodeIndexLeaf(e.children);
  }
}

// ---- The chain link (§2a) ------------------------------------------------------

/** The hash the branch key signs to authorize extending R_{n-1} into R_n. */
export function chainLinkSigningHash(
  preRoot: Uint8Array,
  prevRoot: Uint8Array,
  pubkey: Uint8Array,
): Uint8Array {
  return H(DomainTag.BranchRoot, preRoot, prevRoot, pubkey);
}

export interface ChainExtension {
  /** The full log after the extension, ending in the chain-sig leaf. */
  entries: BranchEntry[];
  /** R_pre_n — root over the intended leaves, before the signature was appended. */
  preRoot: Uint8Array;
  /** R_n — the root to anchor. */
  root: Uint8Array;
  /** sig_n. */
  sig: Uint8Array;
}

/**
 * Extend the branch: append `newEntries` to the existing log, sign the extension
 * against `prevRoot` (the previous anchored root, or the genesis hash for the
 * first link), and append the signature as the rightmost leaf.
 */
export function extendBranch(
  existingEntries: BranchEntry[],
  newEntries: BranchEntry[],
  prevRoot: Uint8Array,
  secretKey: Uint8Array,
  auxRand?: Uint8Array,
): ChainExtension {
  if (newEntries.length === 0) throw new Error("extendBranch: nothing to append");
  if (newEntries.some((e) => e.kind === "chainsig")) {
    throw new Error("extendBranch: chain-sig leaves are appended by the construction, not the caller");
  }
  const intended = [...existingEntries, ...newEntries];
  const preRoot = merkleRoot(intended.map(encodeEntry));
  const pubkey = schnorr.getPublicKey(secretKey);
  const msg = chainLinkSigningHash(preRoot, prevRoot, pubkey);
  const sig = auxRand ? schnorr.sign(msg, secretKey, auxRand) : schnorr.sign(msg, secretKey);
  const entries = [...intended, { kind: "chainsig", sig } as const];
  const root = merkleRoot(entries.map(encodeEntry));
  return { entries, preRoot, root, sig };
}

export interface ChainLinkCheck {
  ok: boolean;
  reason?: string;
  /** Recomputed R_n over the supplied entries (whether or not it matched). */
  root?: Uint8Array;
}

/**
 * Verify one chain link, inverting the construction (§2a): the rightmost leaf is
 * sig_n; strip it, recompute R_pre_n, and check sig_n over
 * H(BranchRoot, R_pre_n, prevRoot, pubkey).
 */
export function verifyChainLink(
  fullEntries: BranchEntry[],
  prevRoot: Uint8Array,
  pubkey: Uint8Array,
): ChainLinkCheck {
  if (fullEntries.length === 0) return { ok: false, reason: "empty log" };
  const last = fullEntries[fullEntries.length - 1]!;
  if (last.kind !== "chainsig") return { ok: false, reason: "rightmost leaf is not the chain signature" };
  const preRoot = merkleRoot(fullEntries.slice(0, -1).map(encodeEntry));
  const msg = chainLinkSigningHash(preRoot, prevRoot, pubkey);
  const root = merkleRoot(fullEntries.map(encodeEntry));
  if (!schnorr.verify(last.sig, msg, pubkey)) {
    return { ok: false, reason: "chain-link signature does not verify against the previous root", root };
  }
  return { ok: true, root };
}

// ---- Full audit (§2a + §7 together) --------------------------------------------

/** One anchored extension of the branch, as published. */
export interface BranchDay {
  /** Label for error messages (the anchor date). */
  date: string;
  /** This extension's appended segment, ending in its chain-sig leaf. */
  entries: BranchEntry[];
  /** The anchored root R_n the operator published for this extension. */
  root: Uint8Array;
}

export interface BranchAudit {
  ok: boolean;
  failures: string[];
  /** Number of links whose signature chain verified back toward the genesis. */
  linksVerified: number;
  /** Recomputed roots, in order (useful to cross-check against anchors). */
  roots: Uint8Array[];
}

/**
 * Walk the whole branch: genesis proof of possession, every link signature, every
 * RFC 6962 consistency proof between consecutive anchored roots, every fingerprint
 * signature, and every summary leaf against the anchor history it claims to index.
 *
 * This is the reader in an audit. "An agent in a hurry trusts the cache. An agent
 * in an audit walks the chain."
 */
export function auditBranch(genesis: Genesis, days: BranchDay[]): BranchAudit {
  const failures: string[] = [];
  const roots: Uint8Array[] = [];
  let linksVerified = 0;

  if (!verifyGenesis(genesis)) {
    return { ok: false, failures: ["genesis signature does not verify (no proof of possession)"], linksVerified, roots };
  }

  let log: BranchEntry[] = [];
  let prevRoot = genesisHash(genesis);
  const anchorHistory: { root: Uint8Array; leafCount: number }[] = [];

  for (const day of days) {
    // Segment shape: entries end in exactly one chain-sig; at most one summary.
    const sigCount = day.entries.filter((e) => e.kind === "chainsig").length;
    if (sigCount !== 1 || day.entries[day.entries.length - 1]!.kind !== "chainsig") {
      failures.push(`${day.date}: segment must end in exactly one chain-sig leaf`);
      break;
    }
    const summaries = day.entries.filter((e) => e.kind === "summary");
    if (summaries.length > 1) {
      failures.push(`${day.date}: more than one summary leaf in a single extension`);
      break;
    }

    // §7 summary: the cache must match the chain (root + leafCount for every past anchor).
    const summary = summaries[0];
    if (summary && summary.kind === "summary") {
      if (summary.tuples.length !== anchorHistory.length) {
        failures.push(
          `${day.date}: summary lists ${summary.tuples.length} anchors; the chain records ${anchorHistory.length}`,
        );
        break;
      }
      let summaryOk = true;
      for (let i = 0; i < summary.tuples.length; i++) {
        const t = summary.tuples[i]!;
        const h = anchorHistory[i]!;
        if (!equalBytes(t.root, h.root) || t.leafCount !== h.leafCount) {
          failures.push(`${day.date}: summary tuple ${i} contradicts the recorded anchor`);
          summaryOk = false;
          break;
        }
      }
      if (!summaryOk) break;
    }

    // Every fingerprint in the segment carries a valid signature.
    for (const e of day.entries) {
      if (e.kind === "fingerprint" && !verifyFingerprintSignature(e.fingerprint)) {
        failures.push(`${day.date}: a fingerprint leaf carries an invalid signature`);
      }
    }
    if (failures.length > 0) break;

    // §2a identity: the link signature binds this exact extension to prevRoot.
    const full = [...log, ...day.entries];
    const link = verifyChainLink(full, prevRoot, genesis.pubkey);
    if (!link.ok || !link.root) {
      failures.push(`${day.date}: ${link.reason ?? "chain link failed"}`);
      break;
    }
    if (!equalBytes(link.root, day.root)) {
      failures.push(`${day.date}: recomputed root does not match the published root`);
      break;
    }

    // §7 content: the previous anchored tree must be a prefix of this one.
    if (log.length > 0) {
      const fullBytes = full.map(encodeEntry);
      const proof = consistencyProof(fullBytes, log.length);
      if (!verifyConsistency(log.length, full.length, prevRoot, link.root, proof)) {
        failures.push(`${day.date}: consistency proof failed — the old tree is not a prefix of the new one`);
        break;
      }
    }

    linksVerified++;
    roots.push(link.root);
    anchorHistory.push({ root: link.root, leafCount: full.length });
    log = full;
    prevRoot = link.root;
  }

  return { ok: failures.length === 0, failures, linksVerified, roots };
}
