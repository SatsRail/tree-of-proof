/**
 * Branch metadata, read side (appendix §2b).
 *
 * "Two layers of metadata close it. Self-description, published by each branch
 * under its own key, is the authority. Index leaves, published by each parent as
 * a catalog of its children, are the cache. The agent reads the cache to
 * navigate. The agent verifies against the authority when it cares."
 *
 * These helpers extract the CURRENT metadata from a branch's audited days
 * (last-published wins — metadata leaves are ordinary log entries, so their
 * history is preserved like everything else) and run the bilateral attestation
 * check: a parent's index claim counts only if the child's own genesis names the
 * parent's genesis hash, signed under the child's key. "A parent that lists a
 * thousand children whose genesis inscriptions do not point back has a thousand
 * text references and zero attested children."
 *
 * Pure and browser-safe. Discovery (mapping a genesis hash to a URL) is NOT the
 * chain's job — see the grove (dataset.ts, ADR 0003): maps get made, but no
 * cartographer redraws the streets.
 */

import { equalBytes } from "./encoding.ts";
import {
  genesisHash,
  type BranchDay,
  type Genesis,
  type IndexChild,
  type SelfDescription,
} from "./branch.ts";

/** The branch's current self-description: the LAST selfdesc leaf across its days. */
export function latestSelfDescription(days: BranchDay[]): SelfDescription | null {
  for (let d = days.length - 1; d >= 0; d--) {
    const entries = days[d]!.entries;
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i]!;
      if (e.kind === "selfdesc") return e.selfDescription;
    }
  }
  return null;
}

/** The parent's current catalog: the LAST index leaf across its days. */
export function latestIndex(days: BranchDay[]): IndexChild[] | null {
  for (let d = days.length - 1; d >= 0; d--) {
    const entries = days[d]!.entries;
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i]!;
      if (e.kind === "index") return e.children;
    }
  }
  return null;
}

export interface AttestationCheck {
  /** The child's genesis names the parent's genesis hash, under the child's key. */
  childDeclaresParent: boolean;
  /** The parent's latest index leaf lists the child's genesis hash. */
  parentListsChild: boolean;
  /** Both directions hold — the §2a/§2b bilateral attestation. */
  bilateral: boolean;
  /**
   * The parent's cached label for the child contradicts the child's own signed
   * self-description. "The child's signed self-description is what the agent
   * trusts. The parent's index is what the agent reads first because it is
   * faster." Null when consistent, unknown, or the child is not listed.
   */
  labelContradiction: { indexLabel: string; childCategory: string } | null;
}

/**
 * Bilateral attestation between a parent and a child branch. Both branches must
 * already have passed their own chain audits — this checks the RELATIONSHIP, not
 * the chains.
 */
export function checkAttestation(
  parentGenesis: Genesis,
  parentIndex: IndexChild[] | null,
  childGenesis: Genesis,
  childSelfDescription: SelfDescription | null,
): AttestationCheck {
  const parentHash = genesisHash(parentGenesis);
  const childHash = genesisHash(childGenesis);

  const childDeclaresParent =
    childGenesis.parentGenesisHash !== undefined &&
    equalBytes(childGenesis.parentGenesisHash, parentHash);

  const indexEntry = parentIndex?.find((c) => equalBytes(c.genesisHash, childHash)) ?? null;
  const parentListsChild = indexEntry !== null;

  let labelContradiction: AttestationCheck["labelContradiction"] = null;
  if (indexEntry && childSelfDescription && indexEntry.label !== childSelfDescription.category) {
    labelContradiction = {
      indexLabel: indexEntry.label,
      childCategory: childSelfDescription.category,
    };
  }

  return {
    childDeclaresParent,
    parentListsChild,
    bilateral: childDeclaresParent && parentListsChild,
    labelContradiction,
  };
}
