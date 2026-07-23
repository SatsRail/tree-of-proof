import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { makeContext } from "../src/context.ts";
import { createFingerprint } from "../src/fingerprint.ts";
import {
  createGenesis,
  genesisHash,
  extendBranch,
  auditBranch,
  type BranchDay,
  type BranchEntry,
  type IndexChild,
} from "../src/branch.ts";
import { latestSelfDescription, latestIndex, checkAttestation } from "../src/metadata.ts";
import { publishEntry, hydrateEntry } from "../src/dataset.ts";

const PARENT_SK = new Uint8Array(32).fill(21);
const CHILD_SK = new Uint8Array(32).fill(22);
const STRANGER_SK = new Uint8Array(32).fill(23);

function fp(sk: Uint8Array, text: string, ts: number): BranchEntry {
  return {
    kind: "fingerprint",
    fingerprint: createFingerprint(utf8ToBytes(text), makeContext("weather/reykjavik", ts), sk),
  };
}

test("selfdesc and index entries survive a chained branch, audit, and JSON round-trip", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const child = createGenesis("weather/reykjavik", CHILD_SK, genesisHash(parent));

  const indexChildren: IndexChild[] = [
    {
      genesisHash: genesisHash(child),
      label: "weather/reykjavik",
      latestRoot: new Uint8Array(32).fill(9),
      anchorCount: 1,
      leafCount: 4,
      latestBlock: 0,
    },
  ];
  const segment: BranchEntry[] = [
    {
      kind: "selfdesc",
      selfDescription: { category: "weather", schema: "index of weather oracles", peers: [] },
    },
    { kind: "index", children: indexChildren },
  ];

  const ext = extendBranch([], segment, genesisHash(parent), PARENT_SK);
  const days: BranchDay[] = [{ date: "day-1", entries: ext.entries, root: ext.root }];

  // Chain audit accepts the new entry kinds.
  const audit = auditBranch(parent, days);
  assert.ok(audit.ok, audit.failures.join("; "));

  // Read-side helpers find the latest metadata.
  const sd = latestSelfDescription(days);
  assert.equal(sd?.category, "weather");
  const idx = latestIndex(days);
  assert.equal(idx?.length, 1);
  assert.equal(idx?.[0]?.label, "weather/reykjavik");

  // JSON publish/hydrate round-trips to identical canonical bytes.
  for (const e of ext.entries) {
    const roundTripped = hydrateEntry(publishEntry(e));
    assert.deepEqual(roundTripped, e);
  }
});

test("a later selfdesc/index supersedes an earlier one (last published wins)", () => {
  const g = createGenesis("weather", PARENT_SK);
  const ext1 = extendBranch(
    [],
    [{ kind: "selfdesc", selfDescription: { category: "weather", schema: "v1", peers: [] } }],
    genesisHash(g),
    PARENT_SK,
  );
  const ext2 = extendBranch(
    ext1.entries,
    [
      fp(PARENT_SK, "obs", 1_784_800_000),
      { kind: "selfdesc", selfDescription: { category: "weather", schema: "v2", peers: [] } },
    ],
    ext1.root,
    PARENT_SK,
  );
  const days: BranchDay[] = [
    { date: "day-1", entries: ext1.entries, root: ext1.root },
    { date: "day-2", entries: ext2.entries.slice(ext1.entries.length), root: ext2.root },
  ];
  assert.equal(latestSelfDescription(days)?.schema, "v2");
});

test("bilateral attestation: both directions hold", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const child = createGenesis("weather/reykjavik", CHILD_SK, genesisHash(parent));
  const index: IndexChild[] = [
    {
      genesisHash: genesisHash(child),
      label: "weather/reykjavik",
      latestRoot: new Uint8Array(32),
      anchorCount: 0,
      leafCount: 0,
      latestBlock: 0,
    },
  ];
  const check = checkAttestation(parent, index, child, {
    category: "weather/reykjavik",
    schema: "",
    peers: [],
  });
  assert.ok(check.childDeclaresParent);
  assert.ok(check.parentListsChild);
  assert.ok(check.bilateral);
  assert.equal(check.labelContradiction, null);
});

test("one-sided: parent lists a child whose genesis does not point back (text reference, not attestation)", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const orphan = createGenesis("weather/reykjavik", CHILD_SK); // no parent pointer — like oracle-a
  const index: IndexChild[] = [
    {
      genesisHash: genesisHash(orphan),
      label: "weather/reykjavik",
      latestRoot: new Uint8Array(32),
      anchorCount: 0,
      leafCount: 0,
      latestBlock: 0,
    },
  ];
  const check = checkAttestation(parent, index, orphan, null);
  assert.equal(check.childDeclaresParent, false);
  assert.equal(check.parentListsChild, true);
  assert.equal(check.bilateral, false);
});

test("one-sided: child declares a parent whose index does not list it", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const child = createGenesis("weather/reykjavik", CHILD_SK, genesisHash(parent));
  const check = checkAttestation(parent, [], child, null);
  assert.equal(check.childDeclaresParent, true);
  assert.equal(check.parentListsChild, false);
  assert.equal(check.bilateral, false);
});

test("a child pointing at a DIFFERENT parent does not attest this one", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const otherParent = createGenesis("climate", STRANGER_SK);
  const child = createGenesis("weather/reykjavik", CHILD_SK, genesisHash(otherParent));
  const check = checkAttestation(parent, null, child, null);
  assert.equal(check.childDeclaresParent, false);
});

test("label contradiction: the index's cache disagrees with the child's signed self-description", () => {
  const parent = createGenesis("weather", PARENT_SK);
  const child = createGenesis("weather/reykjavik", CHILD_SK, genesisHash(parent));
  const index: IndexChild[] = [
    {
      genesisHash: genesisHash(child),
      label: "oncology", // the §2b example: index says oncology, child says cardiology
      latestRoot: new Uint8Array(32),
      anchorCount: 0,
      leafCount: 0,
      latestBlock: 0,
    },
  ];
  const check = checkAttestation(parent, index, child, {
    category: "weather/reykjavik",
    schema: "",
    peers: [],
  });
  assert.ok(check.bilateral, "attestation itself still holds");
  assert.deepEqual(check.labelContradiction, {
    indexLabel: "oncology",
    childCategory: "weather/reykjavik",
  });
});
