# Book example: what the existing implementation establishes

Reviewed September 7, 2026. Implementation baseline: `25298c0` in SatsRail/tree-of-proof. Book baseline: `323c668` in SatsRail/book. This is a focused reproducible editorial check, not an independent security audit. No example data, signatures, keys, receipts, or application behavior changed.

Run from the repository root:

```sh
node docs/reviews/2026-09-07-book-example-check.mjs
npm test
npm run typecheck
```

[Recorded results](2026-09-07-book-example-results.json) accompany the [read-only script](2026-09-07-book-example-check.mjs). The script reads only published records. It makes no network requests and never loads signing keys. Negative probes operate on in-memory copies.

## Findings

- The existing 53 tests pass; type checking passes. These checks are necessary evidence about the tested behavior, not proof of the full design or its social usefulness.
- Local branch audits pass for oracle-a (2 links), oracle-b (1), and weather (1), including signed genesis, extension signatures, and consistency of the supplied history.
- Oracle-a's first datum contains `windMs:22`. The later signed self-description explicitly discloses that day 1 used km/h under that field name. The current fetcher requests `wind_speed_unit=ms`. This is a recorded unit-label problem and subsequent method disclosure, not a separately signed correction of the first measurement.
- The first collection's folder date is July 22; the datum says July 23 at 00:30. Neither date is independently certified by this audit. No original upstream API response was reconstructed, and the project was not independently measuring wind at a physical station.
- The original-byte query returns `PENDING`. Supplying a copy with windMs divided by 3.6 returns `REJECTED`. Altering a stored commitment or dropping the first collection in memory fails the local history audit.
- All 7 stored OTS receipts decode, and each submitted SHA-256 digest matches its recorded root. Every attestation leaf in the retained receipts is `pending`; none contains a Bitcoin attestation. This does not establish that the calendars never anchored the submissions. It establishes that the inspected files do not supply completed proofs. No receipts were upgraded, and no Bitcoin block was verified here.

## Material verifier limitation: cached confirmation is trusted

`resolveBranchQuery` in `packages/core/src/dataset.ts` audits the local signed history and supplied datum, but decides whether the anchor is confirmed using `anchor.resolved.status`. It does not parse or verify the OTS proof. The CLI `verify` path and browser query path call this resolver with the published cache.

The probe changes only that cache in memory to `CONFIRMED` with an invented block height. The result becomes `VERIFIED` without supplying a completed Bitcoin proof. Consequently, the query badge must not be used as independent evidence of Bitcoin anchoring. The adapter's separate `resolve` path verifies receipt/root binding and consults public services, but merely having that adapter does not establish that the query ran it.

Before claiming end-to-end verification, the read path must obtain a checked resolution for the requested root, distinguish missing inputs and network failures, and expose its Bitcoin-chain trust assumptions. An independently validated node or an explicit explorer trust policy is a separate requirement. This extraction documents the issue and avoids the unsupported claim in the book; it does not change protocol or application code.

## What remains untested

The archive contains feeds attributed to different providers, not demonstrated independent physical observations. Upstream dependence, measurement accuracy, public availability through time, omitted records, source independence, key transfers, and organizational consequences remain outside these local checks. There was no controlled comparison with a simpler signed replicated archive.

The existing example is useful because it preserves a mistake and discloses it later. That benefit is already partly supplied by signatures and retained copies. A completed Bitcoin proof would add a distinct prior-existence reference; the example as inspected must not be credited with a proof it does not contain.
