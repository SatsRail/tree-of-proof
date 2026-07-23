/**
 * Oracle logic (appendix §10.1–2, over the §2a branch).
 *
 * init(): create the branch genesis (proof of possession) and anchor the genesis
 * hash itself — "the chain begins with a genesis inscription". observe(): sign an
 * observation now (§2 — the observer signs at observe time) and queue it.
 * anchorDay(): extend the branch — append the queued fingerprints plus a §7
 * summary leaf, sign the extension against the previous anchored root, anchor the
 * new root, publish. upgradeAnchors(): try to upgrade pending OpenTimestamps
 * proofs to Bitcoin-attested ones and refresh the cached resolutions.
 *
 * The provider is the only thing that touches the network; swap MockAnchor for
 * OpenTimestampsAnchor to go from an offline demo to a real Bitcoin anchor.
 */

import {
  createFingerprint,
  createGenesis,
  genesisHash,
  extendBranch,
  auditBranch,
  latestSelfDescription,
  hydrateGenesis,
  hydrateEntry,
  hydrateDay,
  hydrateFingerprint,
  publishEntry,
  publishGenesis,
  makeContext,
  bytesToHex,
  hexToBytes,
  bytesToBase64,
  base64ToBytes,
  PROTOCOL_VERSION,
  type BranchEntry,
  type Fingerprint,
  type SummaryTuple,
  type PublishedAnchor,
  type PublishedBranch,
  type PublishedDay,
  type OracleIndex,
  type BranchAudit,
} from "@top/core";
import { isMockReceipt, type AnchorProvider, type AnchorReceipt } from "@top/anchor-ots";
import * as store from "./store.ts";

function toPublishedAnchor(receipt: AnchorReceipt, rootHex: string, resolvedStatus: {
  status: "CONFIRMED" | "PENDING";
  blockHeight?: number;
  blockTime?: number;
}): PublishedAnchor {
  return {
    root: rootHex,
    proof: bytesToBase64(receipt.proof),
    upgraded: receipt.upgraded,
    resolved: resolvedStatus,
    mock: isMockReceipt(receipt),
  };
}

async function stampAndResolve(
  provider: AnchorProvider,
  root: Uint8Array,
): Promise<PublishedAnchor> {
  const receipt = await provider.stamp(root);
  const resolved = await provider.resolve(root, receipt);
  return toPublishedAnchor(receipt, bytesToHex(root), {
    status: resolved.status,
    ...(resolved.blockHeight !== undefined ? { blockHeight: resolved.blockHeight } : {}),
    ...(resolved.blockTime !== undefined ? { blockTime: resolved.blockTime } : {}),
  });
}

export async function initOracle(
  dir: string,
  secretKey: Uint8Array,
  category: string,
  provider: AnchorProvider,
  parentGenesisHash?: Uint8Array,
): Promise<{ index: OracleIndex; branch: PublishedBranch }> {
  // §2a: where the branch is a child, its genesis names the parent's genesis
  // hash, signed under the child's own key — the child's half of the bilateral
  // attestation. The parent's half is its index leaf (see indexChildren).
  const genesis = createGenesis(category, secretKey, parentGenesisHash);
  const gHash = genesisHash(genesis);

  // "The chain begins with a genesis inscription" — anchor the genesis hash itself.
  const genesisAnchor = await stampAndResolve(provider, gHash);

  const branch: PublishedBranch = {
    version: PROTOCOL_VERSION,
    category,
    genesis: publishGenesis(genesis),
    genesisHash: bytesToHex(gHash),
    genesisAnchor,
    anchors: [],
  };
  const index: OracleIndex = {
    version: PROTOCOL_VERSION,
    category,
    pubkey: branch.genesis.pubkey,
    genesisHash: branch.genesisHash,
    days: [],
  };

  store.saveSecretKey(dir, secretKey);
  store.saveBranch(dir, branch);
  store.saveIndex(dir, index);
  store.clearPending(dir);
  return { index, branch };
}

export function observe(dir: string, datum: Uint8Array, timestamp: number): Fingerprint {
  const index = store.loadIndex(dir);
  if (!index) throw new Error("oracle not initialized (run `init` first)");
  const sk = store.loadSecretKey(dir);
  if (!sk) throw new Error("oracle key missing");
  const ctx = makeContext(index.category, timestamp);
  const fp = createFingerprint(datum, ctx, sk);
  store.queueObservation(dir, datum, {
    version: fp.version,
    commitment: bytesToHex(fp.commitment),
    pubkey: bytesToHex(fp.pubkey),
    sig: bytesToHex(fp.sig),
    context: fp.context,
  });
  return fp;
}

/** Queue a §2b self-description leaf for the next anchor (category comes from the branch). */
export function describe(dir: string, schema: string, peerGenesisHashes: string[] = []): void {
  const index = store.loadIndex(dir);
  if (!index) throw new Error("oracle not initialized");
  store.appendPending(dir, {
    type: "selfdesc",
    selfDescription: { category: index.category, schema, peers: peerGenesisHashes },
  });
}

/**
 * Queue a §2b index leaf cataloging child branches, read from their local data
 * dirs. The label is COPIED from each child's latest self-description (falling
 * back to its genesis category) — the cache the child's own signed
 * self-description can contradict. Listing a child here is the parent's half of
 * the bilateral attestation; it counts only if the child's genesis points back.
 */
export function indexChildren(dir: string, childDirs: string[]): void {
  const index = store.loadIndex(dir);
  if (!index) throw new Error("oracle not initialized");

  const children = childDirs.map((childDir) => {
    const childBranch = store.loadBranch(childDir);
    const childIndex = store.loadIndex(childDir);
    if (!childBranch || !childIndex) throw new Error(`${childDir}: not an initialized oracle dir`);

    const childDays = store.loadAllDays(childDir).map(hydrateDay);
    const sd = latestSelfDescription(childDays);
    const lastAnchor = childBranch.anchors[childBranch.anchors.length - 1];
    const lastDayAnchor = lastAnchor ? store.loadAnchor(childDir, lastAnchor.date) : null;

    return {
      genesisHash: childBranch.genesisHash,
      label: sd?.category ?? childBranch.genesis.category,
      latestRoot: lastAnchor?.root ?? childBranch.genesisHash,
      anchorCount: childBranch.anchors.length,
      leafCount: lastAnchor?.leafCount ?? 0,
      latestBlock: lastDayAnchor?.resolved?.blockHeight ?? 0,
    };
  });

  store.appendPending(dir, { type: "index", children });
}

export interface AnchorDayResult {
  day: PublishedDay;
  anchor: PublishedAnchor;
  leafCount: number;
}

export async function anchorDay(
  dir: string,
  date: string,
  provider: AnchorProvider,
): Promise<AnchorDayResult> {
  const index = store.loadIndex(dir);
  const branch = store.loadBranch(dir);
  if (!index || !branch) throw new Error("oracle not initialized");
  const sk = store.loadSecretKey(dir);
  if (!sk) throw new Error("oracle key missing");
  if (index.days.includes(date)) throw new Error(`an extension for ${date} is already anchored`);
  const lastDate = index.days[index.days.length - 1];
  if (lastDate && date <= lastDate) {
    throw new Error(`the chain is append-only: ${date} does not follow ${lastDate}`);
  }

  const pending = store.loadPending(dir);
  if (pending.length === 0) throw new Error("nothing pending to anchor");

  // Reconstruct the full log from the published days (the chain is the authority).
  const publishedDays = store.loadAllDays(dir);
  const log: BranchEntry[] = publishedDays.flatMap((d) => d.entries.map(hydrateEntry));
  const prevRootHex = branch.anchors[branch.anchors.length - 1]?.root ?? branch.genesisHash;

  // The day's segment: queued entries (observations, self-descriptions, index
  // leaves), then a §7 summary of every past anchor.
  const newEntries: BranchEntry[] = pending.map((p) =>
    p.type === "observation"
      ? { kind: "fingerprint", fingerprint: hydrateFingerprint(p.fingerprint) }
      : p.type === "selfdesc"
        ? hydrateEntry({ kind: "selfdesc", selfDescription: p.selfDescription })
        : hydrateEntry({ kind: "index", children: p.children }),
  );
  if (branch.anchors.length > 0) {
    const tuples: SummaryTuple[] = branch.anchors.map((a) => {
      const dayAnchor = store.loadAnchor(dir, a.date);
      return {
        root: hexToBytes(a.root),
        block: dayAnchor?.resolved?.blockHeight ?? 0,
        valueSpent: dayAnchor?.mock ? "mock" : "aggregated (OTS)",
        leafCount: a.leafCount,
      };
    });
    newEntries.push({ kind: "summary", tuples });
  }

  const ext = extendBranch(log, newEntries, hexToBytes(prevRootHex), sk);
  const anchor = await stampAndResolve(provider, ext.root);

  const day: PublishedDay = {
    version: PROTOCOL_VERSION,
    category: index.category,
    date,
    pubkey: index.pubkey,
    prevRoot: prevRootHex,
    root: bytesToHex(ext.root),
    entries: ext.entries.slice(log.length).map(publishEntry),
  };

  store.writeDay(
    dir,
    date,
    day,
    anchor,
    pending.flatMap((p) => (p.type === "observation" ? [{ datumB64: p.datumB64 }] : [])),
  );
  branch.anchors.push({
    date,
    root: day.root,
    prevRoot: prevRootHex,
    leafCount: ext.entries.length,
  });
  store.saveBranch(dir, branch);
  index.days.push(date);
  store.saveIndex(dir, index);
  store.clearPending(dir);

  return { day, anchor, leafCount: ext.entries.length };
}

export interface UpgradeReport {
  target: string;
  before: string;
  after: string;
  skipped?: string;
}

/** Upgrade pending OTS proofs (genesis + every day) and refresh cached resolutions. */
export async function upgradeAnchors(
  dir: string,
  provider: AnchorProvider,
): Promise<UpgradeReport[]> {
  const branch = store.loadBranch(dir);
  if (!branch) throw new Error("oracle not initialized");
  const reports: UpgradeReport[] = [];

  async function upgradeOne(target: string, anchor: PublishedAnchor): Promise<PublishedAnchor> {
    const before = anchor.resolved?.status ?? "PENDING";
    if (anchor.mock) {
      reports.push({ target, before, after: before, skipped: "mock anchor — nothing to upgrade" });
      return anchor;
    }
    const receipt: AnchorReceipt = { proof: base64ToBytes(anchor.proof), upgraded: anchor.upgraded };
    const upgraded = await provider.upgrade(receipt);
    const resolved = await provider.resolve(hexToBytes(anchor.root), upgraded);
    const next = toPublishedAnchor(upgraded, anchor.root, {
      status: resolved.status,
      ...(resolved.blockHeight !== undefined ? { blockHeight: resolved.blockHeight } : {}),
      ...(resolved.blockTime !== undefined ? { blockTime: resolved.blockTime } : {}),
    });
    reports.push({ target, before, after: next.resolved?.status ?? "PENDING" });
    return next;
  }

  if (branch.genesisAnchor) {
    branch.genesisAnchor = await upgradeOne("genesis", branch.genesisAnchor);
    store.saveBranch(dir, branch);
  }
  for (const a of branch.anchors) {
    const dayAnchor = store.loadAnchor(dir, a.date);
    if (dayAnchor) store.saveAnchor(dir, a.date, await upgradeOne(a.date, dayAnchor));
  }
  return reports;
}

/** Walk the local chain the way an external auditor would. */
export function auditLocal(dir: string): BranchAudit {
  const branch = store.loadBranch(dir);
  if (!branch) throw new Error("oracle not initialized");
  const days = store.loadAllDays(dir);
  return auditBranch(hydrateGenesis(branch.genesis), days.map(hydrateDay));
}
