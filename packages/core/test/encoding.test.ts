import test from "node:test";
import assert from "node:assert/strict";
import {
  encodeUvarint,
  decodeUvarint,
  ByteWriter,
  ByteReader,
  equalBytes,
} from "../src/encoding.ts";

test("uvarint round-trips across boundary values", () => {
  const values = [0, 1, 127, 128, 255, 256, 16383, 16384, 2 ** 32, Number.MAX_SAFE_INTEGER];
  for (const v of values) {
    const enc = encodeUvarint(v);
    const { value, bytesRead } = decodeUvarint(enc);
    assert.equal(value, v, `decode(encode(${v}))`);
    assert.equal(bytesRead, enc.length);
  }
});

test("uvarint encoding is minimal (127 is one byte, 128 is two)", () => {
  assert.deepEqual([...encodeUvarint(127)], [0x7f]);
  assert.deepEqual([...encodeUvarint(128)], [0x80, 0x01]);
  assert.deepEqual([...encodeUvarint(0)], [0x00]);
});

test("decodeUvarint rejects a non-minimal (overlong) encoding", () => {
  // 0x80 0x00 would decode to 0 but is non-minimal (0 must be a single 0x00).
  assert.throws(() => decodeUvarint(Uint8Array.of(0x80, 0x00)), /non-minimal/);
});

test("decodeUvarint rejects truncated input", () => {
  assert.throws(() => decodeUvarint(Uint8Array.of(0x80)), /truncated/);
});

test("encodeUvarint rejects negatives and non-integers", () => {
  assert.throws(() => encodeUvarint(-1), /non-negative/);
  assert.throws(() => encodeUvarint(1.5), /non-negative/);
});

test("ByteWriter/ByteReader round-trip mixed fields", () => {
  const payload = new ByteWriter()
    .string("v1")
    .string("weather/reykjavik")
    .uint(1_753_000_000)
    .bytes(Uint8Array.of(1, 2, 3, 4))
    .byte(0xab)
    .finish();

  const r = new ByteReader(payload);
  assert.equal(r.string(), "v1");
  assert.equal(r.string(), "weather/reykjavik");
  assert.equal(r.uint(), 1_753_000_000);
  assert.deepEqual([...r.bytes()], [1, 2, 3, 4]);
  assert.equal(r.byte(), 0xab);
  assert.equal(r.remaining, 0);
});

test("length-prefixing removes concatenation ambiguity", () => {
  // ("a","bc") and ("ab","c") must encode to different bytes.
  const x = new ByteWriter().string("a").string("bc").finish();
  const y = new ByteWriter().string("ab").string("c").finish();
  assert.ok(!equalBytes(x, y));
});
