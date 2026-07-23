# Domain separation & versioning

Appendix §2, two hygiene rules that are "one line in the spec and a seam if
omitted":

- **Protocol versioning.** Every signed payload carries a version tag, so a future
  change to the commitment format does not orphan old proofs. Verifiers reject
  versions they do not recognize rather than misreading them. The current version
  is `v1` (`PROTOCOL_VERSION` in `hash.ts`), and it is embedded in every domain tag.
- **Domain separation.** Every hash and signature is computed over a domain-tagged
  input, so a signature produced for one context can never be replayed as a
  signature for another.

## Tag registry

Defined once in `packages/core/src/hash.ts` as `DomainTag`. Every value is unique
and embeds the version. Adding a new hashed/signed structure means adding a tag
here **first**.

| Tag | Value | Used for | Status |
|---|---|---|---|
| `Fingerprint` | `fingerprint:v1:` | §2 atomic signed observation: `H(datum, contextBytes)` | live |
| `Genesis` | `genesis:v1:` | §2a genesis: signing hash `H(payload)`, branch id `H(payload, sig)` — the two are disambiguated by the length-prefixed part count | live |
| `BranchRoot` | `branch:v1:` | §2a root-chain link: `H(R_pre_n, R_{n-1}, pubkey)` | live |
| `Summary` | `summary:v1:` | §7 summary leaf (also has entry discriminant `0x03`) | live |
| `Heartbeat` | `heartbeat:v1:` | §5 liveness heartbeat | Phase 3 |
| `KeyLifecycle` | `keylifecycle:v1:` | §2c rotation / revocation / succession / multisig | Phase 3 |
| `SelfDescription` | `selfdesc:v1:` | reserved — §2b self-description is a leaf, separated by entry discriminant `0x04` | reserved |
| `IndexLeaf` | `index:v1:` | reserved — §2b index is a leaf, separated by entry discriminant `0x05` | reserved |

Retired: `collection:v1:` (pre-release only, never inscribed). The §4 "signed
collection" is realized as a day segment of the chained branch — see
[ADR 0002](../adr/0002-branch-model.md).

## Entry-type discriminants

Within the branch's Merkle log, every entry's first byte declares its kind:
`0x01` fingerprint, `0x02` chain signature, `0x03` summary, `0x04`
self-description, `0x05` index (`EntryKind` in `branch.ts`). Same discipline as
the domain tags, applied at the leaf layer — see
[serialization.md](serialization.md).

## RFC 6962 node prefixes

Separate from the string tags above, the Merkle tree uses the single-byte prefixes
`0x00` (leaf) and `0x01` (internal node). These are fixed by RFC 6962 and are not
part of the version-tag registry — see [hashing.md](hashing.md).

## Signatures

BIP340 Schnorr over secp256k1, with **x-only 32-byte public keys** (Taproot /
ordinals compatible). Both the fingerprint commitment and the branch root-chain
link hash the identical pubkey encoding, so a key means the same thing everywhere.
