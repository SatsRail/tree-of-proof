/**
 * @top/core — the pure protocol core of the Tree of Proof.
 *
 * No I/O, no network, no Bitcoin, no OpenTimestamps. This is the only module the
 * Node oracle and the browser verifier both import, so the verification they run
 * is byte-for-byte identical (appendix §1 "verifiability without a referee").
 *
 * The normative reference is the book appendix (see docs/spec/).
 */

// Hashing & domain separation (§2)
export {
  H,
  sha256Hash,
  DomainTag,
  PROTOCOL_VERSION,
  hashLeaf,
  hashNode,
  EMPTY_TREE_HASH,
  MERKLE_LEAF_PREFIX,
  MERKLE_NODE_PREFIX,
  type DomainTagValue,
} from "./hash.ts";

// Canonical encoding (§2 serialization)
export {
  encodeUvarint,
  decodeUvarint,
  ByteWriter,
  ByteReader,
  equalBytes,
  utf8ToBytes,
  concatBytes,
  bytesToHex,
  hexToBytes,
  bytesToBase64,
  base64ToBytes,
} from "./encoding.ts";

// RFC 6962 Merkle tree (§2a, §4)
export {
  merkleRoot,
  inclusionProof,
  verifyInclusion,
  rootFromInclusionProof,
  type InclusionProof,
} from "./merkle.ts";

// RFC 6962 consistency proofs (§7)
export { consistencyProof, verifyConsistency } from "./consistency.ts";

// Context (§2)
export { makeContext, encodeContext, decodeContext, type Context } from "./context.ts";

// Fingerprint primitive (§2)
export {
  commit,
  publicKey,
  generateSecretKey,
  createFingerprint,
  verifyFingerprint,
  verifyFingerprintSignature,
  type Fingerprint,
  type FingerprintCheck,
} from "./fingerprint.ts";

// The branch: genesis, chained signed roots, summary leaves, full audit (§2a, §7)
export {
  createGenesis,
  verifyGenesis,
  genesisHash,
  genesisSigningHash,
  encodeGenesisPayload,
  EntryKind,
  encodeEntry,
  encodeFingerprintLeaf,
  encodeSummaryLeaf,
  encodeChainSigLeaf,
  encodeSelfDescLeaf,
  encodeIndexLeaf,
  chainLinkSigningHash,
  extendBranch,
  verifyChainLink,
  auditBranch,
  type Genesis,
  type BranchEntry,
  type SummaryTuple,
  type SelfDescription,
  type IndexChild,
  type ChainExtension,
  type ChainLinkCheck,
  type BranchDay,
  type BranchAudit,
} from "./branch.ts";

// Branch metadata, read side + bilateral attestation (§2b)
export {
  latestSelfDescription,
  latestIndex,
  checkAttestation,
  type AttestationCheck,
} from "./metadata.ts";

// Four forces (§3)
export { computeForces, type FourForces, type ForcesInput, type Fee } from "./forces.ts";

// Anchor tuple (§2)
export { type ResolvedAnchor, type AnchorStatus } from "./anchor.ts";

// Verification vocabulary (§10)
export { type VerifyResult, type VerifyStatus } from "./verify.ts";

// Published dataset schema + query resolver (§10.3)
export {
  resolveBranchQuery,
  hydrateFingerprint,
  hydrateEntry,
  hydrateGenesis,
  hydrateDay,
  publishFingerprint,
  publishEntry,
  publishGenesis,
  type BranchQuery,
  type PublishedFingerprint,
  type PublishedEntry,
  type PublishedSummaryTuple,
  type PublishedSelfDescription,
  type PublishedIndexChild,
  type PublishedGenesis,
  type PublishedBranch,
  type PublishedAnchor,
  type PublishedAnchorRef,
  type PublishedDay,
  type OracleIndex,
  type PublishedGrove,
} from "./dataset.ts";
