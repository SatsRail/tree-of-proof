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
| `Collection` | `collection:v1:` | §4 signed daily collection root | live |
| `BranchRoot` | `branch:v1:` | §2a root-chain link: `H(R_pre_n, R_{n-1}, pubkey)` | Phase 2 |
| `Summary` | `summary:v1:` | §7 summary leaf | Phase 2 |
| `Heartbeat` | `heartbeat:v1:` | §5 liveness heartbeat | Phase 3 |
| `KeyLifecycle` | `keylifecycle:v1:` | §2c rotation / revocation / succession / multisig | Phase 2 |
| `SelfDescription` | `selfdesc:v1:` | §2b branch self-description leaf | Phase 3 |
| `IndexLeaf` | `index:v1:` | §2b parent index leaf | Phase 3 |

## RFC 6962 node prefixes

Separate from the string tags above, the Merkle tree uses the single-byte prefixes
`0x00` (leaf) and `0x01` (internal node). These are fixed by RFC 6962 and are not
part of the version-tag registry — see [hashing.md](hashing.md).

## Signatures

BIP340 Schnorr over secp256k1, with **x-only 32-byte public keys** (Taproot /
ordinals compatible). Both the fingerprint commitment and the branch root-chain
link hash the identical pubkey encoding, so a key means the same thing everywhere.
