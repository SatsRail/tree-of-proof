# Examples

## oracle-a — a REAL branch (appendix §10.1–2)

This is not a fixture. `oracle-a` is a live branch whose genesis and first chained
root were submitted to the **real OpenTimestamps calendars** on 2026-07-22, with
three real Reykjavík readings fetched from Open-Meteo at observation time.

- **Category:** `weather/reykjavik`
- **Public key:** `cc862c52f034e21b4123c96635d85b81e41a9c518714afbcc696e2e33035954a`
- **Genesis hash:** `ea50facafedfd8a758bcf76524c3d9941ba909715d5ee072cbd8eefffe7cca1e`
- **First anchored root (2026-07-22):** `e276349c3a0c075bdd26961cd47bf9bc0c956e46bcecfe0d99e872e11c96a46a`
- **Anchors:** real `.ots` proofs (committed in `days/*/anchor.json` and
  `branch.json`), **PENDING** until the calendar's aggregation transaction
  confirms on Bitcoin.

Because this branch is a historical record, it is **not regenerable** — that is
the point. The signing key lives in `key.json`, which is **gitignored**: back it
up privately. Without it the branch can never be extended (key rotation is a
Phase 3 mechanic).

### Upgrade the proofs once Bitcoin has them

A fresh OTS proof carries a calendar attestation only; the Bitcoin attestation
lands when the calendar anchors (typically a few hours). Then:

```bash
node apps/oracle/src/cli.ts upgrade --dir examples/oracle-a
```

When every line reports `CONFIRMED`, re-copy the dataset into the verifier and
rebuild (see below) — the same observations then verify as VERIFIED with a block
height instead of PENDING.

### Verify from the CLI

```bash
PK=cc862c52f034e21b4123c96635d85b81e41a9c518714afbcc696e2e33035954a
node apps/oracle/src/cli.ts verify --dir examples/oracle-a --pubkey $PK --date 2026-07-22 \
  --observation "$(node -e 'const o=require("./examples/oracle-a/days/2026-07-22/observations.json");process.stdout.write(Buffer.from(o[0].datumB64,"base64").toString())')"
```

### Audit the chain the way a stranger would

```bash
node apps/oracle/src/cli.ts audit --dir examples/oracle-a
```

### Extend the branch (a new day)

```bash
node apps/oracle/src/cli.ts observe --dir examples/oracle-a --weather
node apps/oracle/src/cli.ts anchor  --dir examples/oracle-a --ots
```

The new segment will carry a §7 summary leaf indexing every prior anchor, and its
chain signature binds it to the previous root — an editor cannot drop or rewrite a
day without breaking every later link.

### Refresh the verifier's bundled copy

```bash
cp examples/oracle-a/index.json examples/oracle-a/branch.json apps/verifier/public/data/
cp -R examples/oracle-a/days apps/verifier/public/data/
npm run verifier:build
```

(`key.json` and `pending.json` are private and never copied or committed.)

## Coming next (appendix §10.4–5)

- `oracle-b` — a second, unrelated oracle on the same schedule, so convergence and
  divergence become locatable.
- `counter-commitment` — a third party committing a disagreement in the same shape
  as agreement.
