import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes, bytesToHex } from "@noble/hashes/utils.js";
import { makeContext } from "../src/context.ts";
import { createFingerprint, publicKey } from "../src/fingerprint.ts";
import {
  createGenesis,
  genesisHash,
  extendBranch,
  type BranchEntry,
} from "../src/branch.ts";
import {
  resolveBranchQuery,
  publishEntry,
  publishGenesis,
  type PublishedBranch,
  type PublishedDay,
  type PublishedAnchor,
} from "../src/dataset.ts";

const SK = new Uint8Array(32).fill(11);
const PK_HEX = bytesToHex(publicKey(SK));
const CATEGORY = "weather/reykjavik";

const OBS_1 = utf8ToBytes(JSON.stringify({ tempC: 8.4, at: "2026-07-20T06:00Z" }));
const OBS_2 = utf8ToBytes(JSON.stringify({ tempC: 11.2, at: "2026-07-21T12:00Z" }));

/** Publish an honest two-day branch and return everything a verifier would fetch. */
function publishFixture() {
  const genesis = createGenesis(CATEGORY, SK);
  const gHash = genesisHash(genesis);

  const day1Entries: BranchEntry[] = [
    { kind: "fingerprint", fingerprint: createFingerprint(OBS_1, makeContext(CATEGORY, 1_784_707_200), SK) },
  ];
  const ext1 = extendBranch([], day1Entries, gHash, SK);

  const day2Entries: BranchEntry[] = [
    { kind: "fingerprint", fingerprint: createFingerprint(OBS_2, makeContext(CATEGORY, 1_784_800_000), SK) },
    {
      kind: "summary",
      tuples: [{ root: ext1.root, block: 0, valueSpent: "aggregated (OTS)", leafCount: ext1.entries.length }],
    },
  ];
  const ext2 = extendBranch(ext1.entries, day2Entries, ext1.root, SK);

  const branch: PublishedBranch = {
    version: "v1",
    category: CATEGORY,
    genesis: publishGenesis(genesis),
    genesisHash: bytesToHex(gHash),
    genesisAnchor: null,
    anchors: [
      { date: "2026-07-20", root: bytesToHex(ext1.root), prevRoot: bytesToHex(gHash), leafCount: ext1.entries.length },
      { date: "2026-07-21", root: bytesToHex(ext2.root), prevRoot: bytesToHex(ext1.root), leafCount: ext2.entries.length },
    ],
  };

  const day1: PublishedDay = {
    version: "v1",
    category: CATEGORY,
    date: "2026-07-20",
    pubkey: PK_HEX,
    prevRoot: bytesToHex(gHash),
    root: bytesToHex(ext1.root),
    entries: ext1.entries.map(publishEntry),
  };
  const day2: PublishedDay = {
    version: "v1",
    category: CATEGORY,
    date: "2026-07-21",
    pubkey: PK_HEX,
    prevRoot: bytesToHex(ext1.root),
    root: bytesToHex(ext2.root),
    entries: ext2.entries.slice(ext1.entries.length).map(publishEntry),
  };

  const confirmedAnchor = (root: string): PublishedAnchor => ({
    root,
    proof: "bW9jaw==",
    upgraded: true,
    resolved: { status: "CONFIRMED", blockHeight: 905_500, blockTime: 1_784_900_000 },
    mock: true,
  });

  return { branch, day1, day2, confirmedAnchor };
}

test("a committed observation on an intact chain with a confirmed anchor is VERIFIED", () => {
  const f = publishFixture();
  const r = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: f.confirmedAnchor(f.day2.root),
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-21",
    observation: OBS_2,
  });
  assert.equal(r.status, "VERIFIED", r.reason);
  assert.equal(r.details.linksVerified, 2);
  assert.equal(r.details.blockHeight, 905_500);
});

test("day-1 observations stay verifiable under the day-1 anchor after the chain grows", () => {
  const f = publishFixture();
  const r = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: f.confirmedAnchor(f.day1.root),
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-20",
    observation: OBS_1,
  });
  assert.equal(r.status, "VERIFIED", r.reason);
  assert.equal(r.details.linksVerified, 1, "audit up to the queried date only");
});

test("a tampered observation is REJECTED (hash invalid)", () => {
  const f = publishFixture();
  const r = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: f.confirmedAnchor(f.day2.root),
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-21",
    observation: utf8ToBytes(JSON.stringify({ tempC: 99.9, at: "2026-07-21T12:00Z" })),
  });
  assert.equal(r.status, "REJECTED");
  assert.match(r.reason, /hash invalid/);
});

test("a rewritten historical leaf breaks the whole chain — REJECTED even for a matching observation", () => {
  const f = publishFixture();
  // Operator serves a day-1 file whose observation was swapped after day 2 was anchored.
  const forged = createFingerprint(utf8ToBytes("history, edited"), makeContext(CATEGORY, 1_784_707_200), SK);
  const day1Tampered: PublishedDay = {
    ...f.day1,
    entries: [publishEntry({ kind: "fingerprint", fingerprint: forged }), f.day1.entries[1]!],
  };
  const r = resolveBranchQuery({
    branch: f.branch,
    days: [day1Tampered, f.day2],
    anchor: f.confirmedAnchor(f.day2.root),
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-21",
    observation: OBS_2, // itself untouched — but the branch it hangs on has fallen
  });
  assert.equal(r.status, "REJECTED");
  assert.match(r.reason, /chain is broken/);
});

test("no day published for the date is ABSENT; foreign pubkey is ABSENT", () => {
  const f = publishFixture();
  const absentDate = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: null,
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-22",
    observation: OBS_2,
  });
  assert.equal(absentDate.status, "ABSENT");

  const foreignKey = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: f.confirmedAnchor(f.day2.root),
    queryPubkeyHex: bytesToHex(publicKey(new Uint8Array(32).fill(99))),
    queryDate: "2026-07-21",
    observation: OBS_2,
  });
  assert.equal(foreignKey.status, "ABSENT");
});

test("an unconfirmed anchor is PENDING; an anchor for a different root is REJECTED", () => {
  const f = publishFixture();
  const pending = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: { root: f.day2.root, proof: "bW9jaw==", upgraded: false, resolved: { status: "PENDING" }, mock: true },
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-21",
    observation: OBS_2,
  });
  assert.equal(pending.status, "PENDING");

  const wrongRoot = resolveBranchQuery({
    branch: f.branch,
    days: [f.day1, f.day2],
    anchor: f.confirmedAnchor(f.day1.root), // confirmed, but for the other day's root
    queryPubkeyHex: PK_HEX,
    queryDate: "2026-07-21",
    observation: OBS_2,
  });
  assert.equal(wrongRoot.status, "REJECTED");
  assert.match(wrongRoot.reason, /different root/);
});
