# Threat model & seams

The substrate is honest; the *reading* of it has to be defended. Appendix §8a:
"None of these break the substrate. All of them degrade the reading." This file
records what the implementation does and does not defend, so a builder does not
mistake "anchored" for "true."

## §8a engineering threats

| Attack | What it costs | What the reader sees | Implementation stance |
|---|---|---|---|
| **Sybil children** | one genesis inscription + fee per fake child | many shallow, synchronized histories | Phase 2 (branch/parent attestation). Fraud migrates from cardinality to cost. |
| **Collusion** | coordinated independent-looking oracles | correlated key-creation dates, synced anchor cadences | Not detectable, only evidenced. Diversity of writers is the mitigation. |
| **Source dependence** | N oracles reposting one upstream feed | convergence that is really one source | Disclosure convention only (Phase 3 self-description); checkable socially. |
| **Targeted data withholding** | serve datum to allies, withhold from auditors | data served only from the operator's own endpoint | Content-addressed mirrors (Phase 4). §1 availability invites them. |
| **Key compromise** | steal a private key | contested leaves in a later-revoked window | Phase 2 key lifecycle (`§2c`) narrows the window; multisig narrows it further. |
| **Commitment farming** | inscribe both sides, reveal only winners | a "prophet" with old, paid-for, hash-valid hits and no misses | A reading rule, not a protocol rule: unrevealed commitments discount revealed ones. |
| **Reputation cash-in** | sell the key / spend accrued weight on one lie | weight with an obvious one-shot buyer | Honest transfer is visible (Phase 2 hand-off leaf); dishonest transfer is not. Discount weight with an obvious buyer. |

## §9 The eight seams

A builder should expect to meet all eight. Meeting them is part of building.

1. **Wealth bias survives hard money.** Costly signals favor the party with more to spend.
2. **The trunk is abstract.** Bitcoin is the trunk only by convention of reading.
3. **After money, who mines?** If Bitcoin's role drifts to epistemic substrate, the mining incentive must be re-derived.
4. **The compass only works on agents that consult it.**
5. **Weight is not meaning.** The four forces are necessary, not sufficient, conditions for truth. This is why `forces.ts` records a vector and refuses to output a score.
6. **The timescale of rot.** Centuries-scale scar preservation has not been built before.
7. **The mirror has a gate.** The infrastructure inherits the access asymmetry of the tools that made it.
8. **The data can go dark.** The chain holds the anchor, not the datum. §1 availability reduces but does not remove targeted withholding.

## What the code explicitly refuses to do

- **No scoring engine.** `forces.ts` returns the recorded vector `(t, fee, work, p, hv)`
  and never collapses it into a single number. Appendix and the book are emphatic:
  "Infrastructure takes signals and preserves them." A weighting function is the
  reader's to choose.
- **No fabricated fee.** See [anchoring.md](anchoring.md).
