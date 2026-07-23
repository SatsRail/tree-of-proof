import test from "node:test";
import assert from "node:assert/strict";
import { MockAnchor, isMockReceipt } from "../src/index.ts";

const root = new Uint8Array(32).fill(0xab);

test("mock stamp -> resolve reports PENDING until confirmed", async () => {
  const a = new MockAnchor();
  const receipt = await a.stamp(root);
  assert.ok(isMockReceipt(receipt));
  const res = await a.resolve(root, receipt);
  assert.equal(res.status, "PENDING");
});

test("confirmed mock reports CONFIRMED with block height/time", async () => {
  const a = new MockAnchor({ confirmed: true, blockHeight: 907_123, blockTime: 1_753_050_000 });
  const receipt = await a.stamp(root);
  const res = await a.resolve(root, receipt);
  assert.equal(res.status, "CONFIRMED");
  assert.equal(res.blockHeight, 907_123);
  assert.equal(res.blockTime, 1_753_050_000);
});

test("resolve rejects a receipt for a different root", async () => {
  const a = new MockAnchor({ confirmed: true });
  const receipt = await a.stamp(root);
  const otherRoot = new Uint8Array(32).fill(0x01);
  await assert.rejects(() => a.resolve(otherRoot, receipt), /does not commit to this root/);
});

test("stamp rejects a non-32-byte root", async () => {
  const a = new MockAnchor();
  await assert.rejects(() => a.stamp(new Uint8Array(16)), /32 bytes/);
});
