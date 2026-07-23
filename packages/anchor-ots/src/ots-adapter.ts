/**
 * OpenTimestamps anchoring adapter (appendix §4, §10.2).
 *
 * Write path (`stamp`, `upgrade`) submits to calendar servers — Node side.
 * Read path (`resolve`) verifies the proof against Bitcoin via a block explorer —
 * browser-safe. Both use `@lacrypta/typescript-opentimestamps`, whose only runtime
 * dependency is `@noble/hashes` (the same crypto the core uses).
 *
 * `resolve` re-checks that the `.ots` proof's file hash equals the root we care
 * about, so a proof for some other root can never be passed off as this one — the
 * appendix §2 rule that "the binding must reach the payload".
 */

import { submit, upgrade, verify, read, write, verifiers } from "@lacrypta/typescript-opentimestamps";
import { equalBytes, type ResolvedAnchor } from "@top/core";
import type { AnchorProvider, AnchorReceipt } from "./port.ts";
import { blockstreamBlockTime, type BlockTimeSource } from "./bitcoin-header.ts";

export interface OtsOptions {
  /** Calendar servers to submit to. Defaults to the library's default calendars. */
  calendarUrls?: URL[];
  /** Where to read block header times for the §3 Time force. Defaults to blockstream. */
  blockTimeSource?: BlockTimeSource;
}

export class OpenTimestampsAnchor implements AnchorProvider {
  readonly #calendarUrls?: URL[];
  readonly #blockTime: BlockTimeSource;

  constructor(opts: OtsOptions = {}) {
    if (opts.calendarUrls) this.#calendarUrls = opts.calendarUrls;
    this.#blockTime = opts.blockTimeSource ?? blockstreamBlockTime;
  }

  async stamp(root: Uint8Array): Promise<AnchorReceipt> {
    assertRoot(root);
    const { timestamp, errors } = await submit("sha256", root, undefined, this.#calendarUrls);
    if (timestamp.tree.leaves.size() === 0 && timestamp.tree.edges.size() === 0) {
      throw new AggregateError(errors, "OpenTimestamps: every calendar submission failed");
    }
    return { proof: write(timestamp), upgraded: false };
  }

  async upgrade(receipt: AnchorReceipt): Promise<AnchorReceipt> {
    const ts = read(receipt.proof);
    const { timestamp } = await upgrade(ts);
    return { proof: write(timestamp), upgraded: true };
  }

  async resolve(root: Uint8Array, receipt: AnchorReceipt): Promise<ResolvedAnchor> {
    assertRoot(root);
    const ts = read(receipt.proof);
    if (ts.fileHash.algorithm !== "sha256" || !equalBytes(ts.fileHash.value, root)) {
      throw new Error("OpenTimestamps: proof does not commit to this root");
    }

    const { attestations } = await verify(ts, {
      blockstream: verifiers.verifyViaBlockstream,
      blockchainInfo: verifiers.verifyViaBlockchainInfo,
    });

    const heights = Object.keys(attestations)
      .map((h) => Number(h))
      .filter((h) => Number.isFinite(h))
      .sort((a, b) => a - b);

    if (heights.length === 0) {
      return { root, status: "PENDING" };
    }

    const blockHeight = heights[0]!;
    const blockTime = await this.#blockTime(blockHeight);
    return { root, status: "CONFIRMED", blockHeight, blockTime };
  }
}

function assertRoot(root: Uint8Array): void {
  if (root.length !== 32) throw new Error(`anchor root must be 32 bytes, got ${root.length}`);
}
