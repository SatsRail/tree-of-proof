import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes, bytesToHex } from "@noble/hashes/utils.js";
import { makeContext } from "../src/context.ts";
import { createFingerprint, publicKey } from "../src/fingerprint.ts";
import {
  createGenesis,
  verifyGenesis,
  genesisHash,
  extendBranch,
  verifyChainLink,
  auditBranch,
  type BranchDay,
  type BranchEntry,
  type SummaryTuple,
} from "../src/branch.ts";

const SK = new Uint8Array(32).fill(7);
const PK = publicKey(SK);
const CATEGORY = "weather/reykjavik";

function fp(text: string, ts: number): BranchEntry {
  return {
    kind: "fingerprint",
    fingerprint: createFingerprint(utf8ToBytes(text), makeContext(CATEGORY, ts), SK),
  };
}

/** Build an honest N-day branch; day k > 1 carries a truthful summary leaf. */
function honestBranch(dayCount: number) {
  const genesis = createGenesis(CATEGORY, SK);
  let log: BranchEntry[] = [];
  let prevRoot = genesisHash(genesis);
  const anchorHistory: { root: Uint8Array; leafCount: number }[] = [];
  const days: BranchDay[] = [];

  for (let d = 1; d <= dayCount; d++) {
    const newEntries: BranchEntry[] = [
      fp(`obs-${d}-a`, 1_784_700_000 + d * 100),
      fp(`obs-${d}-b`, 1_784_700_050 + d * 100),
    ];
    if (anchorHistory.length > 0) {
      const tuples: SummaryTuple[] = anchorHistory.map((h) => ({
        root: h.root,
        block: 0,
        valueSpent: "aggregated (OTS)",
        leafCount: h.leafCount,
      }));
      newEntries.push({ kind: "summary", tuples });
    }
    const ext = extendBranch(log, newEntries, prevRoot, SK);
    days.push({ date: `day-${d}`, entries: ext.entries.slice(log.length), root: ext.root });
    anchorHistory.push({ root: ext.root, leafCount: ext.entries.length });
    log = ext.entries;
    prevRoot = ext.root;
  }
  return { genesis, days };
}

test("genesis verifies and its hash is stable; a tampered genesis fails", () => {
  const g = createGenesis(CATEGORY, SK);
  assert.ok(verifyGenesis(g));
  assert.equal(bytesToHex(genesisHash(g)), bytesToHex(genesisHash(g)));
  assert.ok(!verifyGenesis({ ...g, category: "weather/oslo" }));
});

test("a child genesis binds its parent's genesis hash under its own signature", () => {
  const parent = createGenesis("weather", SK);
  const childSk = new Uint8Array(32).fill(9);
  const child = createGenesis("weather/reykjavik", childSk, genesisHash(parent));
  assert.ok(verifyGenesis(child));
  // Re-pointing the child at a different parent invalidates the signature.
  assert.ok(!verifyGenesis({ ...child, parentGenesisHash: new Uint8Array(32).fill(1) }));
});

test("a single chain link extends from the genesis and verifies", () => {
  const g = createGenesis(CATEGORY, SK);
  const ext = extendBranch([], [fp("obs-1", 1_784_700_100)], genesisHash(g), SK);
  const check = verifyChainLink(ext.entries, genesisHash(g), PK);
  assert.ok(check.ok, check.reason);
  assert.equal(bytesToHex(check.root!), bytesToHex(ext.root));
});

test("a link signature does not verify against the wrong previous root", () => {
  const g = createGenesis(CATEGORY, SK);
  const ext = extendBranch([], [fp("obs-1", 1_784_700_100)], genesisHash(g), SK);
  const check = verifyChainLink(ext.entries, new Uint8Array(32).fill(0xee), PK);
  assert.ok(!check.ok);
  assert.match(check.reason!, /does not verify/);
});

test("tampering any leaf under an anchored root breaks the link", () => {
  const g = createGenesis(CATEGORY, SK);
  const ext = extendBranch(
    [],
    [fp("obs-1", 1_784_700_100), fp("obs-2", 1_784_700_200)],
    genesisHash(g),
    SK,
  );
  const tampered = [...ext.entries];
  tampered[0] = fp("REWRITTEN", 1_784_700_100);
  const check = verifyChainLink(tampered, genesisHash(g), PK);
  assert.ok(!check.ok);
});

test("an honest three-day branch audits clean, summaries included", () => {
  const { genesis, days } = honestBranch(3);
  const audit = auditBranch(genesis, days);
  assert.ok(audit.ok, audit.failures.join("; "));
  assert.equal(audit.linksVerified, 3);
  assert.equal(audit.roots.length, 3);
});

test("silently dropping a day is detected (the hole this module closes)", () => {
  const { genesis, days } = honestBranch(3);
  const withDrop = [days[0]!, days[2]!]; // operator serves day 1 and day 3, hides day 2
  const audit = auditBranch(genesis, withDrop);
  assert.ok(!audit.ok);
  assert.equal(audit.linksVerified, 1, "only day 1 verifies; day 3 cannot chain over the gap");
});

test("rewriting an old observation after later anchors exist is detected", () => {
  const { genesis, days } = honestBranch(3);
  const rewritten = days.map((d) => ({ ...d, entries: [...d.entries] }));
  rewritten[0]!.entries[0] = fp("history, edited", 1_784_700_100);
  const audit = auditBranch(genesis, rewritten);
  assert.ok(!audit.ok);
});

test("a summary leaf that contradicts the chain is detected even though the operator signed it", () => {
  // Build day 1 honestly, then have the operator SIGN a lying summary on day 2.
  const genesis = createGenesis(CATEGORY, SK);
  const ext1 = extendBranch([], [fp("obs-1", 1_784_700_100)], genesisHash(genesis), SK);
  const lyingTuples: SummaryTuple[] = [
    { root: ext1.root, block: 0, valueSpent: "aggregated (OTS)", leafCount: 999 }, // wrong leafCount
  ];
  const ext2 = extendBranch(
    ext1.entries,
    [fp("obs-2", 1_784_700_200), { kind: "summary", tuples: lyingTuples }],
    ext1.root,
    SK,
  );
  const days: BranchDay[] = [
    { date: "day-1", entries: ext1.entries, root: ext1.root },
    { date: "day-2", entries: ext2.entries.slice(ext1.entries.length), root: ext2.root },
  ];
  const audit = auditBranch(genesis, days);
  assert.ok(!audit.ok);
  assert.ok(audit.failures.some((f) => f.includes("summary")), audit.failures.join("; "));
});

test("a foreign key cannot extend someone else's branch", () => {
  const genesis = createGenesis(CATEGORY, SK);
  const thiefSk = new Uint8Array(32).fill(0x42);
  const ext = extendBranch([], [fp("obs-1", 1_784_700_100)], genesisHash(genesis), thiefSk);
  const days: BranchDay[] = [{ date: "day-1", entries: ext.entries, root: ext.root }];
  const audit = auditBranch(genesis, days);
  assert.ok(!audit.ok, "link signed by a different key must not verify under the branch pubkey");
});
