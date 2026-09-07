# Historical example branches

These are retained example records, not a claim of continuous operation. Three branches have receipts for submissions to
the **actual OpenTimestamps calendars** (2026-07-22/23), observing real weather
feeds. None of it is a regenerable fixture — these are historical records. Each
branch's signing key lives in its `key.json`, which is **gitignored: back them up
privately**. Without a key its branch can never be extended (rotation is a
Phase 3 mechanic).

[`grove.json`](grove.json) is the map: genesis hash → URL. It carries zero
authority — every entry is checkable by fetching the branch, recomputing its
genesis hash, and auditing its chain (see `docs/adr/0003-grove.md`).

The [September 7, 2026 audit](../docs/reviews/2026-09-07-book-example.md) checks these records without modifying them. All retained receipts contain pending attestations. Local history checks pass, but the query verifier trusts a confirmation cache; its badge alone is not proof of Bitcoin anchoring.

## The three branches

| dir | category | role | genesis hash |
|---|---|---|---|
| `weather/` | `weather` | parent / category branch: self-description + index of children | `c926c136…bcc10a64` |
| `oracle-a/` | `weather/reykjavik` | Open-Meteo feed; days 2026-07-22 and -23 | `ea50faca…fe7cca1e` |
| `oracle-b/` | `weather/reykjavik` | MET Norway feed (§10.4: same category, different source, different key) | `bfcb1e9a…32b04381` |

**The attestation asymmetry is intentional.** `oracle-b`'s genesis names the
parent (bilateral ✓). `oracle-a`'s genesis was inscribed BEFORE the parent
existed and geneses are immutable — so the parent's index lists it, but it reads
forever as "a text reference, not an attested child." That is §2a's pricing
working, preserved rather than hidden. (`oracle-a` day 1 also committed an
Open-Meteo wind value in km/h under a `windMs` field; day 2's self-description
discloses it. The chain keeps your mistakes — that is the point.)

## Upgrade the proofs once Bitcoin has them

Fresh OTS proofs carry only calendar attestations for the first few hours. Then:

```bash
for d in examples/weather examples/oracle-a examples/oracle-b; do
  node apps/oracle/src/cli.ts upgrade --dir "$d"
done
```

When everything reports `CONFIRMED`, refresh the verifier bundle (below) — the
same observations flip from PENDING to VERIFIED with real block heights.

## Daily operation (any or all branches)

```bash
node apps/oracle/src/cli.ts observe --dir examples/oracle-a --weather
node apps/oracle/src/cli.ts observe --dir examples/oracle-b --weather --source met-no
node apps/oracle/src/cli.ts anchor  --dir examples/oracle-a --ots
node apps/oracle/src/cli.ts anchor  --dir examples/oracle-b --ots
node apps/oracle/src/cli.ts index   --dir examples/weather --children examples/oracle-a,examples/oracle-b
node apps/oracle/src/cli.ts anchor  --dir examples/weather --ots
```

Audit any branch the way a stranger would: `cli.ts audit --dir <dir>`.

## Refresh the verifier's bundled copy

```bash
for b in weather oracle-a oracle-b; do
  mkdir -p "apps/verifier/public/data/branches/$b"
  cp "examples/$b/index.json" "examples/$b/branch.json" "apps/verifier/public/data/branches/$b/"
  cp -R "examples/$b/days" "apps/verifier/public/data/branches/$b/"
done
sed 's|"url": "|"url": "branches/|' examples/grove.json > apps/verifier/public/data/grove.json
npm run verifier:build
```

(`key.json` and `pending.json` are private and never copied or committed.)

## Still to come (appendix §10.5)

- `counter-commitment` — a third party committing a disagreement in the same
  shape as agreement, findable through the same grove.
