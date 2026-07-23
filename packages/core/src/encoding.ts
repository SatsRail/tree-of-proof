/**
 * Canonical binary encoding primitives for the Tree of Proof.
 *
 * The appendix (§2) requires that "every concatenated input is length-prefixed"
 * and that serialization be deterministic and versioned, so that the oracle and
 * the browser verifier recompute *byte-identical* inputs. Raw JSON is avoided in
 * the hashed path because JSON canonicalization is fragile; instead every hashed
 * or signed structure is built from the length-prefixed TLV grammar below.
 *
 * There is exactly one integer wire format: canonical unsigned LEB128 varint.
 * "Canonical" means the decoder rejects non-minimal encodings, so a given number
 * has exactly one valid byte representation.
 */

import { utf8ToBytes, concatBytes, bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

export { utf8ToBytes, concatBytes, bytesToHex, hexToBytes };

/** Portable base64 encode (Node and browser), for opaque proof blobs. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  // btoa exists in browsers and modern Node globals.
  return btoa(binary);
}

/** Portable base64 decode (Node and browser). */
export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Encode a non-negative integer as a canonical (minimal) unsigned LEB128 varint. */
export function encodeUvarint(value: number): Uint8Array {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`uvarint: non-negative integer required, got ${value}`);
  }
  if (value > Number.MAX_SAFE_INTEGER) {
    throw new RangeError("uvarint: exceeds MAX_SAFE_INTEGER");
  }
  const out: number[] = [];
  let v = value;
  do {
    let byte = v % 128;
    v = Math.floor(v / 128);
    if (v > 0) byte |= 0x80;
    out.push(byte);
  } while (v > 0);
  return Uint8Array.from(out);
}

/** Decode a canonical unsigned LEB128 varint. Rejects truncated and non-minimal input. */
export function decodeUvarint(
  buf: Uint8Array,
  offset = 0,
): { value: number; bytesRead: number } {
  let result = 0;
  let mul = 1;
  let pos = offset;
  for (let i = 0; ; i++) {
    if (pos >= buf.length) throw new RangeError("uvarint: truncated");
    if (i >= 8) throw new RangeError("uvarint: too long (exceeds safe integer range)");
    const byte = buf[pos++]!;
    result += (byte & 0x7f) * mul;
    if (result > Number.MAX_SAFE_INTEGER) throw new RangeError("uvarint: exceeds MAX_SAFE_INTEGER");
    if ((byte & 0x80) === 0) {
      // Minimal-encoding check: a multi-byte varint must not end in a 0x00 group.
      if (byte === 0x00 && i > 0) throw new RangeError("uvarint: non-minimal encoding");
      return { value: result, bytesRead: pos - offset };
    }
    mul *= 128;
  }
}

/**
 * Deterministic writer for length-prefixed structures. Every field is written as
 * `uvarint(length) || bytes`, so a concatenation of fields is unambiguous.
 */
export class ByteWriter {
  #chunks: Uint8Array[] = [];

  /** Append a length-prefixed byte field. */
  bytes(b: Uint8Array): this {
    this.#chunks.push(encodeUvarint(b.length), b);
    return this;
  }

  /** Append a length-prefixed UTF-8 string field. */
  string(s: string): this {
    return this.bytes(utf8ToBytes(s));
  }

  /** Append a bare (unprefixed) unsigned integer as a varint. */
  uint(n: number): this {
    this.#chunks.push(encodeUvarint(n));
    return this;
  }

  /** Append a single raw byte (used for tag/discriminant bytes). */
  byte(n: number): this {
    this.#chunks.push(Uint8Array.of(n & 0xff));
    return this;
  }

  finish(): Uint8Array {
    return concatBytes(...this.#chunks);
  }
}

/** Matching reader for {@link ByteWriter}. */
export class ByteReader {
  #buf: Uint8Array;
  #pos: number;

  constructor(buf: Uint8Array, offset = 0) {
    this.#buf = buf;
    this.#pos = offset;
  }

  get position(): number {
    return this.#pos;
  }

  get remaining(): number {
    return this.#buf.length - this.#pos;
  }

  /** Read a length-prefixed byte field. */
  bytes(): Uint8Array {
    const { value: len, bytesRead } = decodeUvarint(this.#buf, this.#pos);
    this.#pos += bytesRead;
    if (this.#pos + len > this.#buf.length) throw new RangeError("ByteReader: field length exceeds buffer");
    const out = this.#buf.subarray(this.#pos, this.#pos + len);
    this.#pos += len;
    return out;
  }

  /** Read a length-prefixed UTF-8 string field. */
  string(): string {
    return new TextDecoder("utf-8", { fatal: true }).decode(this.bytes());
  }

  /** Read a bare varint. */
  uint(): number {
    const { value, bytesRead } = decodeUvarint(this.#buf, this.#pos);
    this.#pos += bytesRead;
    return value;
  }

  /** Read a single raw byte. */
  byte(): number {
    if (this.#pos >= this.#buf.length) throw new RangeError("ByteReader: out of bytes");
    return this.#buf[this.#pos++]!;
  }
}

/** Length-preserving byte-equality check for hashes and signatures. */
export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}
