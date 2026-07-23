import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes, bytesToHex } from "@noble/hashes/utils.js";
import { makeContext } from "../src/context.ts";
import {
  commit,
  createFingerprint,
  verifyFingerprint,
  verifyFingerprintSignature,
  generateSecretKey,
  publicKey,
} from "../src/fingerprint.ts";

const datum = utf8ToBytes(JSON.stringify({ wind: 7.2, tempC: 3.1, hPa: 1011 }));
const ctx = makeContext("weather/reykjavik", 1_753_000_320);

test("commit is deterministic and domain-separated by context", () => {
  const a = commit(datum, ctx);
  const b = commit(datum, ctx);
  assert.equal(bytesToHex(a), bytesToHex(b));

  const otherCategory = commit(datum, makeContext("weather/oslo", 1_753_000_320));
  assert.notEqual(bytesToHex(a), bytesToHex(otherCategory));

  const otherTime = commit(datum, makeContext("weather/reykjavik", 1_753_000_321));
  assert.notEqual(bytesToHex(a), bytesToHex(otherTime));
});

test("a fingerprint verifies against its datum (hash + signature)", () => {
  const sk = generateSecretKey();
  const fp = createFingerprint(datum, ctx, sk);
  assert.equal(fp.pubkey.length, 32, "x-only pubkey");
  assert.equal(fp.sig.length, 64, "BIP340 signature");
  assert.deepEqual([...fp.pubkey], [...publicKey(sk)]);

  const check = verifyFingerprint(fp, datum);
  assert.ok(check.hashValid && check.sigValid && check.ok);
  assert.ok(verifyFingerprintSignature(fp));
});

test("a tampered datum breaks hash validity but not the signature", () => {
  const sk = generateSecretKey();
  const fp = createFingerprint(datum, ctx, sk);
  const tampered = utf8ToBytes(JSON.stringify({ wind: 9.9, tempC: 3.1, hPa: 1011 }));

  const check = verifyFingerprint(fp, tampered);
  assert.equal(check.hashValid, false, "content diverged from commitment");
  assert.equal(check.sigValid, true, "signature over the original commitment still valid");
  assert.equal(check.ok, false);
});

test("a foreign key does not verify the signature", () => {
  const fp = createFingerprint(datum, ctx, generateSecretKey());
  const forged = { ...fp, pubkey: publicKey(generateSecretKey()) };
  assert.equal(verifyFingerprintSignature(forged), false);
});

test("deterministic signing with fixed auxRand reproduces the same signature", () => {
  const sk = new Uint8Array(32).fill(7);
  const aux = new Uint8Array(32).fill(0);
  const a = createFingerprint(datum, ctx, sk, aux);
  const b = createFingerprint(datum, ctx, sk, aux);
  assert.equal(bytesToHex(a.sig), bytesToHex(b.sig));
  assert.ok(verifyFingerprintSignature(a));
});
