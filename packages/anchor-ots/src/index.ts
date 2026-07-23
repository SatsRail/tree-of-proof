/**
 * @top/anchor-ots — the anchoring port and its adapters.
 *
 * All Bitcoin / OpenTimestamps I/O is isolated in this package. The pure core
 * never imports it.
 */

export type { AnchorProvider, AnchorReceipt } from "./port.ts";
export { OpenTimestampsAnchor, type OtsOptions } from "./ots-adapter.ts";
export { MockAnchor, isMockReceipt, type MockAnchorOptions } from "./mock.ts";
export {
  blockstreamBlockTime,
  mempoolBlockTime,
  type BlockTimeSource,
} from "./bitcoin-header.ts";
