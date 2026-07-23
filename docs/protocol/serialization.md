# Canonical serialization

Everything that gets hashed or signed is built from one deterministic binary
grammar (`packages/core/src/encoding.ts`). Raw JSON is **not** used in the hashed
path — JSON canonicalization is fragile, and a single re-ordered key or reformatted
number would change the bytes and break verification. JSON appears only at the I/O
edges (what the oracle writes to disk, what the verifier UI reads).

## Integers: canonical unsigned LEB128 varint

One integer format, everywhere. `encodeUvarint` / `decodeUvarint`.

- Little-endian base-128, high bit = continuation.
- **Canonical**: the decoder rejects non-minimal encodings, so each number has
  exactly one valid byte form. `0` is `0x00`; `0x80 0x00` is rejected.
- Range is `[0, Number.MAX_SAFE_INTEGER]`; overlong / truncated input throws.

## Structures: length-prefixed fields

`ByteWriter` / `ByteReader`. Every variable field is written as
`uvarint(length) || bytes`, so a concatenation of fields is unambiguous.

- `.string(s)` — length-prefixed UTF-8.
- `.bytes(b)` — length-prefixed raw bytes.
- `.uint(n)` — a bare varint (fixed-position numeric field).
- `.byte(n)` — a single discriminant byte.

## Encoded structures (v1)

**Context** (`encodeContext`):
```
string(version) || string(category) || uint(timestamp)
```

**Collection leaf** (`encodeLeaf`) — the canonical record for a fingerprint as it
sits in a collection's Merkle tree:
```
string(version) || bytes(commitment) || bytes(pubkey) || bytes(sig) || bytes(encodeContext(context))
```

Because leaf bytes are what the Merkle tree commits to, `encodeLeaf` must be stable
forever for `v1`. A format change is a new version tag, not an edit.
