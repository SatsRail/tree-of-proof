# Examples

## oracle-a (appendix §10.1)

A one-oracle, one-key, one-category dataset — a Reykjavík weather station with
three daily observations, anchored under a single signed Merkle root.

- **Category:** `weather/reykjavik`
- **Public key:** `4f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa`
- **Anchor:** a **mock** confirmed anchor (block 905123). Not a real Bitcoin
  timestamp — it exists so the demo verifies offline. Re-anchor with `--ots` for a
  real OpenTimestamps proof.

The signing key is a throwaway demo key (`0x11…11`) and is **not committed**
(`key.json` is gitignored). Only the published dataset — `index.json` and `days/`
— is committed, which is exactly what the verifier needs. The static verifier
(`apps/verifier`) serves a copy of this dataset.

### Regenerate

```bash
KEY=1111111111111111111111111111111111111111111111111111111111111111
node apps/oracle/src/cli.ts init    --dir examples/oracle-a --category weather/reykjavik --key $KEY
node apps/oracle/src/cli.ts observe --dir examples/oracle-a --json '{"source":"demo","station":"reykjavik","at":"2026-07-20T06:00Z","tempC":8.4,"windMs":5.1,"hPa":1009}' --time 1784707200
node apps/oracle/src/cli.ts observe --dir examples/oracle-a --json '{"source":"demo","station":"reykjavik","at":"2026-07-20T12:00Z","tempC":11.2,"windMs":6.7,"hPa":1008}' --time 1784728800
node apps/oracle/src/cli.ts observe --dir examples/oracle-a --json '{"source":"demo","station":"reykjavik","at":"2026-07-20T18:00Z","tempC":9.9,"windMs":4.3,"hPa":1010}' --time 1784750400
node apps/oracle/src/cli.ts anchor  --dir examples/oracle-a --date 2026-07-20 --height 905123 --btime 1784760000
```

### Verify from the CLI

```bash
PK=4f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa
node apps/oracle/src/cli.ts verify --dir examples/oracle-a --pubkey $PK --date 2026-07-20 \
  --observation '{"source":"demo","station":"reykjavik","at":"2026-07-20T12:00Z","tempC":11.2,"windMs":6.7,"hPa":1008}'
# -> VERIFIED
```

## Coming next (appendix §10.4–5)

- `oracle-b` — a second, unrelated oracle on the same schedule, so convergence and
  divergence become locatable.
- `counter-commitment` — a third party committing a disagreement in the same shape
  as agreement.
