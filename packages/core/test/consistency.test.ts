import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { merkleRoot } from "../src/merkle.ts";
import { consistencyProof, verifyConsistency } from "../src/consistency.ts";

const entriesOf = (n: number) => Array.from({ length: n }, (_, i) => utf8ToBytes(`leaf-${i}`));

test("consistency proofs verify for every m <= n across sizes 1..24", () => {
  for (let n = 1; n <= 24; n++) {
    const entries = entriesOf(n);
    const secondRoot = merkleRoot(entries);
    for (let m = 1; m <= n; m++) {
      const firstRoot = merkleRoot(entries.slice(0, m));
      const proof = consistencyProof(entries, m);
      assert.ok(
        verifyConsistency(m, n, firstRoot, secondRoot, proof),
        `m=${m} n=${n} should be consistent`,
      );
    }
  }
});

test("equal sizes need an empty proof and equal roots", () => {
  const entries = entriesOf(5);
  const root = merkleRoot(entries);
  assert.deepEqual(consistencyProof(entries, 5), []);
  assert.ok(verifyConsistency(5, 5, root, root, []));
});

test("a dropped/rewritten old leaf breaks consistency", () => {
  const entries = entriesOf(8);
  const secondRoot = merkleRoot(entries);
  const proof = consistencyProof(entries, 5);

  // Attacker claims a different old root (as if an old leaf were rewritten).
  const tamperedOld = merkleRoot([...entriesOf(4), utf8ToBytes("REWRITTEN")]);
  assert.equal(verifyConsistency(5, 8, tamperedOld, secondRoot, proof), false);
});

test("a new tree that is not a prefix extension fails", () => {
  const oldEntries = entriesOf(5);
  const firstRoot = merkleRoot(oldEntries);
  // A "new" tree whose first 5 leaves differ from the old ones.
  const forkedEntries = [...entriesOf(4), utf8ToBytes("DIVERGED"), utf8ToBytes("leaf-5")];
  const secondRoot = merkleRoot(forkedEntries);
  const proof = consistencyProof(forkedEntries, 5);
  assert.equal(verifyConsistency(5, 6, firstRoot, secondRoot, proof), false);
});
