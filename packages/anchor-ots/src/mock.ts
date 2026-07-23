/**
 * Mock anchoring provider — NOT a real anchor.
 *
 * OpenTimestamps confirmation takes hours (a real Bitcoin block), and calendar /
 * explorer access needs the network. This provider lets the oracle, the verifier,
 * the tests, and the committed examples run end-to-end offline and deterministically.
 *
 * It proves nothing about Bitcoin. It only carries a receipt that binds to a root
 * (so the plumbing — stamp, resolve, the verifier's PENDING/CONFIRMED branch — is
 * exercised honestly) and reports whatever confirmation status it was configured
 * with. Anything built on a MockAnchor must label its anchors as un-anchored.
 */

import { equalBytes, concatBytes, utf8ToBytes, type ResolvedAnchor } from "@top/core";
import type { AnchorProvider, AnchorReceipt } from "./port.ts";

const MOCK_MAGIC = utf8ToBytes("tree-of-proof:mock-anchor:v1:");

export interface MockAnchorOptions {
  /** If false (default), resolve() reports PENDING. If true, reports CONFIRMED. */
  confirmed?: boolean;
  /** Block height reported when confirmed. */
  blockHeight?: number;
  /** Block header time (unix seconds) reported when confirmed. */
  blockTime?: number;
}

function mockProof(root: Uint8Array): Uint8Array {
  return concatBytes(MOCK_MAGIC, root);
}

export class MockAnchor implements AnchorProvider {
  readonly #opts: Required<MockAnchorOptions>;

  constructor(opts: MockAnchorOptions = {}) {
    this.#opts = {
      confirmed: opts.confirmed ?? false,
      blockHeight: opts.blockHeight ?? 0,
      blockTime: opts.blockTime ?? 0,
    };
  }

  async stamp(root: Uint8Array): Promise<AnchorReceipt> {
    if (root.length !== 32) throw new Error(`anchor root must be 32 bytes, got ${root.length}`);
    return { proof: mockProof(root), upgraded: this.#opts.confirmed };
  }

  async upgrade(receipt: AnchorReceipt): Promise<AnchorReceipt> {
    return { proof: receipt.proof, upgraded: true };
  }

  async resolve(root: Uint8Array, receipt: AnchorReceipt): Promise<ResolvedAnchor> {
    if (!equalBytes(receipt.proof, mockProof(root))) {
      throw new Error("MockAnchor: receipt does not commit to this root");
    }
    if (!this.#opts.confirmed) return { root, status: "PENDING" };
    return {
      root,
      status: "CONFIRMED",
      blockHeight: this.#opts.blockHeight,
      blockTime: this.#opts.blockTime,
    };
  }
}

/** True if a receipt is a mock proof (used by UIs to label anchors as not-real). */
export function isMockReceipt(receipt: AnchorReceipt): boolean {
  if (receipt.proof.length < MOCK_MAGIC.length) return false;
  return equalBytes(receipt.proof.subarray(0, MOCK_MAGIC.length), MOCK_MAGIC);
}
