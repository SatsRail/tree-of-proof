# Specification boundaries

The short companion note in the book is a reader's entry point, not a protocol specification. Detailed design material now lives in this repository.

## Implemented v1

The [protocol documents](../protocol/), their referenced code, and tests describe the existing v1 encoding and verification behavior. Where a document overstates the implementation, the [focused example audit](../reviews/2026-09-07-book-example.md) records the discrepancy; it is not permission to treat the stronger prose as implemented.

- [Hashing](../protocol/hashing.md)
- [Domain separation](../protocol/domain-separation.md)
- [Serialization](../protocol/serialization.md)
- [Anchoring and trust boundary](../protocol/anchoring.md)
- [Threat model](../protocol/threat-model.md)

The [preserved book sketch](../design/book-v2.1-323c668/37-appendix-implementation-sketch.md) is a design snapshot. Existing references to appendix section numbers point to that archived organization. It has not been adopted as an amendment to v1.

## Differences requiring a version or implementation decision

| Topic | Implemented baseline `25298c0` | Preserved later book sketch |
| --- | --- | --- |
| Genesis and first extension | Genesis hashed and anchored separately; first log starts empty and its first signature refers to the genesis hash. | Initializes the cumulative list with signed genesis and a Merkle root. These roots are not interchangeable. |
| Observation context | Version, category, claimed timestamp; fingerprint binding uses v1 domain-separated encoding. | Calls for explicit branch/domain context and a richer observation field list. |
| Branch signature | Domain-tagged hash of pre-signature root, predecessor root, public key. Signature leaf contains signature bytes. | Proposes signed branch identifier, list size, and a typed record carrying the signed fields. |
| Consistency reference | RFC 6962 tree conventions and tests. | Cites RFC 9162 for the ordered-prefix property; no automatic format migration. |
| Query outcome | ABSENT / REJECTED / PENDING / VERIFIED; cached confirmation is trusted. | Requires separate incomplete-input reporting and complete anchoring checks. See the reproduced cache-trust limitation. |
| Key lifecycle and heartbeat freshness | Roadmap work; no completed lifecycle or heartbeat implementation. | Describes desired rules and explicitly unresolved activation/freshness questions. |
| Privacy | Public example data and deterministic commitments. | Hiding commitments and controlled retrieval are requirements for confidential use, not a reviewed implementation. |

Changing byte encodings, genesis conventions, or signed fields must preserve the interpretation of old records. It needs an explicit protocol-version decision, test vectors, and a compatibility strategy. The book extraction changes none of those bytes.

## Section map for historical references

| Sketch section | Current implementation or work area |
| --- | --- |
| §1 properties | Design constraints; anchoring and availability limits remain. |
| §2 fingerprint | core/fingerprint.ts, context.ts, hash.ts; v1 differences above. |
| §2a branch | core/branch.ts; ADR 0002. |
| §2b metadata | core/metadata.ts; ADR 0003. |
| §2c lifecycle | Roadmap, not implemented. |
| §3 four forces | core/forces.ts; quantities require scoped interpretation. |
| §4 collections | Branch day segments and anchor-ots adapter. |
| §5 silence | Roadmap, including fresh activity and search scope. |
| §7 history | core/consistency.ts and branch summaries. |
| §8–9 threats | docs/protocol/threat-model.md plus current review findings. |
| §10 example | apps/oracle, apps/verifier, examples; inspect the audit before interpreting their status. |
