import test from "node:test";
import assert from "node:assert/strict";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  merkleRoot,
  inclusionProof,
  verifyInclusion,
  rootFromInclusionProof,
} from "../src/merkle.ts";
import { hashLeaf, hashNode, EMPTY_TREE_HASH } from "../src/hash.ts";

const d = (s: string) => utf8ToBytes(s);

test("empty tree hash equals SHA256 of empty string (RFC 6962)", () => {
  assert.equal(
    bytesToHex(EMPTY_TREE_HASH),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal(bytesToHex(merkleRoot([])), bytesToHex(EMPTY_TREE_HASH));
});

test("single-leaf root is the RFC 6962 leaf hash SHA256(0x00 || d0)", () => {
  const leaf = d("hello");
  const expected = sha256(new Uint8Array([0x00, ...leaf]));
  assert.equal(bytesToHex(merkleRoot([leaf])), bytesToHex(expected));
  assert.equal(bytesToHex(merkleRoot([leaf])), bytesToHex(hashLeaf(leaf)));
});

test("two- and three-leaf roots match hand-computed RFC 6962 structure", () => {
  const [a, b, c] = [d("a"), d("b"), d("c")];
  // n=2: hashNode(leaf(a), leaf(b))
  assert.equal(
    bytesToHex(merkleRoot([a, b])),
    bytesToHex(hashNode(hashLeaf(a), hashLeaf(b))),
  );
  // n=3: k=2 -> hashNode(hashNode(leaf(a),leaf(b)), leaf(c))
  assert.equal(
    bytesToHex(merkleRoot([a, b, c])),
    bytesToHex(hashNode(hashNode(hashLeaf(a), hashLeaf(b)), hashLeaf(c))),
  );
});

test("inclusion proofs round-trip for every leaf across tree sizes 1..33", () => {
  for (let n = 1; n <= 33; n++) {
    const entries = Array.from({ length: n }, (_, i) => d(`entry-${n}-${i}`));
    const root = merkleRoot(entries);
    for (let i = 0; i < n; i++) {
      const proof = inclusionProof(entries, i);
      assert.equal(proof.treeSize, n);
      assert.ok(
        verifyInclusion(entries[i]!, proof, root),
        `leaf ${i} of ${n} should verify`,
      );
      // audit path length is ceil(log2(n)) for a balanced-ish RFC 6962 tree
      assert.ok(proof.auditPath.length <= Math.ceil(Math.log2(Math.max(2, n))));
    }
  }
});

test("a tampered leaf fails verification against the honest root", () => {
  const entries = [d("a"), d("b"), d("c"), d("d"), d("e")];
  const root = merkleRoot(entries);
  const proof = inclusionProof(entries, 2);
  assert.ok(verifyInclusion(entries[2]!, proof, root));
  assert.ok(!verifyInclusion(d("TAMPERED"), proof, root));
});

test("a wrong index in the proof fails", () => {
  const entries = [d("a"), d("b"), d("c"), d("d")];
  const root = merkleRoot(entries);
  const proof = inclusionProof(entries, 1);
  const forged = { ...proof, index: 2 };
  assert.ok(!verifyInclusion(entries[1]!, forged, root));
});

test("malformed proof (over-long audit path) returns null root", () => {
  const entries = [d("a"), d("b")];
  const proof = inclusionProof(entries, 0);
  const tooLong = { ...proof, auditPath: [...proof.auditPath, hashLeaf(d("x"))] };
  assert.equal(rootFromInclusionProof(entries[0]!, tooLong), null);
});
