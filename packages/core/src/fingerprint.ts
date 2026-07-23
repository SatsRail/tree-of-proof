/**
 * The Fingerprint primitive (appendix §2) — the atomic unit.
 *
 *   sig = Sign(privkey, H(datum || context))
 *
 * with H domain-separated and length-prefixed. The full `datum` lives off chain
 * (appendix §1 "Selective disclosure"); the leaf carries only the commitment,
 * the signing public key, and the signature. Verification re-fetches the datum,
 * recomputes the commitment, and checks the signature — no referee.
 *
 * Signatures are BIP340 Schnorr over secp256k1 with x-only 32-byte public keys,
 * matching Taproot/ordinals (appendix §2 anchoring note).
 */

import { schnorr } from "@noble/curves/secp256k1.js";
import { H, DomainTag } from "./hash.ts";
import { equalBytes } from "./encoding.ts";
import { encodeContext, type Context } from "./context.ts";

export interface Fingerprint {
  version: string;
  context: Context;
  /** 32-byte commitment: H(Fingerprint, datum, encodeContext(context)). */
  commitment: Uint8Array;
  /** 32-byte x-only BIP340 public key. */
  pubkey: Uint8Array;
  /** 64-byte BIP340 Schnorr signature over the commitment. */
  sig: Uint8Array;
}

/** The commitment a fingerprint signs: H(datum || context), domain-separated. */
export function commit(datum: Uint8Array, context: Context): Uint8Array {
  return H(DomainTag.Fingerprint, datum, encodeContext(context));
}

/** Derive the 32-byte x-only public key for a 32-byte secret key. */
export function publicKey(secretKey: Uint8Array): Uint8Array {
  return schnorr.getPublicKey(secretKey);
}

/** Generate a fresh 32-byte secret key. */
export function generateSecretKey(): Uint8Array {
  return schnorr.utils.randomSecretKey();
}

/**
 * Build a fingerprint over a datum. `auxRand` (optional) makes signing
 * deterministic when supplied (used for reproducible test vectors); omit it for
 * normal BIP340 randomized signing.
 */
export function createFingerprint(
  datum: Uint8Array,
  context: Context,
  secretKey: Uint8Array,
  auxRand?: Uint8Array,
): Fingerprint {
  const commitment = commit(datum, context);
  const pubkey = schnorr.getPublicKey(secretKey);
  const sig = auxRand
    ? schnorr.sign(commitment, secretKey, auxRand)
    : schnorr.sign(commitment, secretKey);
  return { version: context.version, context, commitment, pubkey, sig };
}

export interface FingerprintCheck {
  /** Does the re-fetched datum still hash to the committed value? (§3 hash validity) */
  hashValid: boolean;
  /** Is the signature valid over the commitment under the claimed key? */
  sigValid: boolean;
  ok: boolean;
}

/** Full check given the re-fetched datum: hash validity AND signature. */
export function verifyFingerprint(fp: Fingerprint, datum: Uint8Array): FingerprintCheck {
  const recomputed = commit(datum, fp.context);
  const hashValid = equalBytes(recomputed, fp.commitment);
  const sigValid = schnorr.verify(fp.sig, fp.commitment, fp.pubkey);
  return { hashValid, sigValid, ok: hashValid && sigValid };
}

/** Signature-only check (does not require the datum). */
export function verifyFingerprintSignature(fp: Fingerprint): boolean {
  return schnorr.verify(fp.sig, fp.commitment, fp.pubkey);
}
