# Canonical serialization

Protocol structures use a deterministic binary grammar (`packages/core/src/encoding.ts`). Observation payloads remain exact caller-supplied bytes. In the weather example those bytes are JSON text: reordering fields or changing number formatting changes the commitment. The binary wrapper does not semantically canonicalize the JSON observation. Published dataset JSON is decoded into the specified protocol fields before those fields are encoded and checked.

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

**Genesis payload** (`encodeGenesisPayload`, §2a) — what the branch key signs as
proof of possession; the branch id is `H(Genesis, payload, sig)`:
```
string(version) || string(category) || bytes(pubkey) || byte(hasParent) || [bytes(parentGenesisHash)]
```

### Branch log entries

Every leaf in the branch's Merkle log starts with a **one-byte entry-type
discriminant**, so no entry of one kind can be parsed as another (`branch.ts`,
`EntryKind`):

**Fingerprint entry** (`0x01`) — a signed observation:
```
byte(0x01) || string(version) || bytes(commitment) || bytes(pubkey) || bytes(sig) || bytes(encodeContext(context))
```

**Chain-signature entry** (`0x02`) — sig_n, the rightmost leaf of every anchored
root (§2a):
```
byte(0x02) || bytes(sig)
```

**Summary entry** (`0x03`) — the §7 self-index; one tuple per past anchor:
```
byte(0x03) || uint(count) || count × ( bytes(root) || uint(block) || string(valueSpent) || uint(leafCount) )
```
`block` is `0` while that anchor's Bitcoin attestation is still pending at summary
time; `valueSpent` is a decimal sat count, `"aggregated (OTS)"` under
OpenTimestamps, or `"mock"` for mock anchors (see
[anchoring.md](anchoring.md)). The summary is a cache; the chain data is the
authority, and the audit checks the cache against it.

**Self-description entry** (`0x04`, §2b) — the branch's own declaration: what it
is of, what its leaves look like, which peers it recognizes. The AUTHORITY a
parent's index is checked against:
```
byte(0x04) || string(version) || string(category) || string(schema) || uint(n) || n × bytes(peerGenesisHash)
```

**Index entry** (`0x05`, §2b) — a parent's catalog of its children, refreshed at
the parent's anchors. The CACHE. Children are referenced by genesis hash (the
durable id); mapping ids to URLs is the grove's job, not the chain's:
```
byte(0x05) || string(version) || uint(n) ||
  n × ( bytes(genesisHash) || string(label) || bytes(latestRoot) || uint(anchorCount) || uint(leafCount) || uint(latestBlock) )
```
`label` is copied from the child's self-description; a contradiction between the
two is mechanically detectable and the child's signed word wins. A listed child
counts as attested only if the child's own genesis names this parent's genesis
hash (bilateral attestation, §2a).

Because entry bytes are what the Merkle log commits to, these encodings must be
stable forever for `v1`. A format change is a new version tag, not an edit.
