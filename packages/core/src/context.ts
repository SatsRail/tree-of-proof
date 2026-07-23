/**
 * Observation context (appendix §2).
 *
 * The context "binds the observation to its category, timestamp, and any
 * collection root under which it will be anchored". The collection root is a
 * forward reference (it is not known until the day's tree is built), so in this
 * implementation collection membership is proven by Merkle inclusion into the
 * signed root rather than baked into the per-leaf commitment. The context that
 * IS folded into the commitment is the category and the observation timestamp,
 * plus the protocol version.
 */

import { ByteWriter, ByteReader } from "./encoding.ts";
import { PROTOCOL_VERSION } from "./hash.ts";

export interface Context {
  /** Protocol version tag (appendix §2 "Protocol versioning"). */
  version: string;
  /** What the observation is of, e.g. "weather/reykjavik". */
  category: string;
  /** Observation time, unix seconds. */
  timestamp: number;
}

export function makeContext(
  category: string,
  timestamp: number,
  version: string = PROTOCOL_VERSION,
): Context {
  if (category.length === 0) throw new Error("context: category must be non-empty");
  if (!Number.isInteger(timestamp) || timestamp < 0) {
    throw new Error("context: timestamp must be a non-negative integer (unix seconds)");
  }
  return { version, category, timestamp };
}

/** Canonical, deterministic serialization of a context. */
export function encodeContext(ctx: Context): Uint8Array {
  return new ByteWriter()
    .string(ctx.version)
    .string(ctx.category)
    .uint(ctx.timestamp)
    .finish();
}

export function decodeContext(bytes: Uint8Array): Context {
  const r = new ByteReader(bytes);
  const version = r.string();
  const category = r.string();
  const timestamp = r.uint();
  return { version, category, timestamp };
}
