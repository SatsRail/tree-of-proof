/**
 * Block-header source — the appendix §1 "no referee" trust boundary, made explicit.
 *
 * Confirming that an anchored root really sits in a Bitcoin block, and reading that
 * block's timestamp for the §3 Time force, ultimately wants a Bitcoin node. A
 * browser cannot run one. So the header source is a swappable function: the MVP
 * default cross-checks a public explorer; a deeper audit points it at your own node.
 * Whatever you choose, it is a documented knob, not a hidden default.
 */

export type BlockTimeSource = (height: number) => Promise<number>;

/** Read a block's header time (unix seconds) from blockstream.info. */
export const blockstreamBlockTime: BlockTimeSource = async (height: number): Promise<number> => {
  const hashRes = await fetch(`https://blockstream.info/api/block-height/${height}`);
  if (!hashRes.ok) throw new Error(`blockstream: height ${height} lookup failed (${hashRes.status})`);
  const hash = (await hashRes.text()).trim();
  const blockRes = await fetch(`https://blockstream.info/api/block/${hash}`);
  if (!blockRes.ok) throw new Error(`blockstream: block ${hash} lookup failed (${blockRes.status})`);
  const block = (await blockRes.json()) as { timestamp: number };
  return block.timestamp;
};

/** Read a block's header time (unix seconds) from mempool.space. */
export const mempoolBlockTime: BlockTimeSource = async (height: number): Promise<number> => {
  const hashRes = await fetch(`https://mempool.space/api/block-height/${height}`);
  if (!hashRes.ok) throw new Error(`mempool: height ${height} lookup failed (${hashRes.status})`);
  const hash = (await hashRes.text()).trim();
  const blockRes = await fetch(`https://mempool.space/api/block/${hash}`);
  if (!blockRes.ok) throw new Error(`mempool: block ${hash} lookup failed (${blockRes.status})`);
  const block = (await blockRes.json()) as { timestamp: number };
  return block.timestamp;
};
