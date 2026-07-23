import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { utf8ToBytes, resolveBranchQuery } from "@top/core";
import { MockAnchor } from "@top/anchor-ots";
import { initOracle, observe, anchorDay, auditLocal } from "../src/oracle.ts";
import * as store from "../src/store.ts";

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "top-oracle-"));
}

const OBS_D1 = utf8ToBytes(JSON.stringify({ tempC: 3.1, windMs: 7.2, at: "2026-07-20T12:00Z" }));
const OBS_D2 = utf8ToBytes(JSON.stringify({ tempC: 4.0, windMs: 5.5, at: "2026-07-21T12:00Z" }));

function query(dir: string, pubkey: string, date: string, observation: Uint8Array) {
  return resolveBranchQuery({
    branch: store.loadBranch(dir),
    days: store.loadAllDays(dir).filter((d) => d.date <= date),
    anchor: store.loadAnchor(dir, date),
    queryPubkeyHex: pubkey,
    queryDate: date,
    observation,
  });
}

test("two-day chained oracle: audit + VERIFIED / REJECTED / ABSENT / PENDING", async () => {
  const dir = tmp();
  try {
    const sk = new Uint8Array(32).fill(3);
    const confirmed = new MockAnchor({ confirmed: true, blockHeight: 905_123, blockTime: 1_784_760_000 });

    const { index, branch } = await initOracle(dir, sk, "weather/reykjavik", confirmed);
    assert.equal(branch.genesisAnchor?.resolved?.status, "CONFIRMED");
    assert.equal(branch.genesisAnchor?.mock, true);

    // Day 1: two observations, first chain link (points back to the genesis hash).
    observe(dir, OBS_D1, 1_784_728_800);
    observe(dir, utf8ToBytes("second reading"), 1_784_730_000);
    const day1 = await anchorDay(dir, "2026-07-20", confirmed);
    assert.equal(day1.day.prevRoot, branch.genesisHash);
    assert.equal(day1.day.entries.length, 3, "2 fingerprints + chain-sig (no summary on the first link)");

    // Day 2: one observation; the segment must carry a summary of anchor 1.
    observe(dir, OBS_D2, 1_784_815_200);
    const day2 = await anchorDay(dir, "2026-07-21", confirmed);
    assert.equal(day2.day.prevRoot, day1.day.root);
    const summary = day2.day.entries.find((e) => e.kind === "summary");
    assert.ok(summary && summary.kind === "summary", "day 2 carries a summary leaf");
    assert.equal(summary.tuples.length, 1);
    assert.equal(summary.tuples[0]!.root, day1.day.root);
    assert.equal(summary.tuples[0]!.leafCount, day1.leafCount);

    // The local audit walks clean.
    const audit = auditLocal(dir);
    assert.ok(audit.ok, audit.failures.join("; "));
    assert.equal(audit.linksVerified, 2);

    // Verdicts.
    assert.equal(query(dir, index.pubkey, "2026-07-20", OBS_D1).status, "VERIFIED");
    assert.equal(query(dir, index.pubkey, "2026-07-21", OBS_D2).status, "VERIFIED");
    assert.equal(
      query(dir, index.pubkey, "2026-07-21", utf8ToBytes("tampered")).status,
      "REJECTED",
    );
    assert.equal(query(dir, index.pubkey, "2026-07-22", OBS_D2).status, "ABSENT");

    // Day 3 anchored but not yet confirmed -> PENDING.
    observe(dir, utf8ToBytes("third day"), 1_784_900_000);
    await anchorDay(dir, "2026-07-22", new MockAnchor({ confirmed: false }));
    assert.equal(query(dir, index.pubkey, "2026-07-22", utf8ToBytes("third day")).status, "PENDING");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("append-only is enforced at the store level and rewritten history is caught on disk", async () => {
  const dir = tmp();
  try {
    const sk = new Uint8Array(32).fill(5);
    const confirmed = new MockAnchor({ confirmed: true, blockHeight: 905_200, blockTime: 1_784_760_000 });
    const { index } = await initOracle(dir, sk, "weather/reykjavik", confirmed);

    observe(dir, OBS_D1, 1_784_728_800);
    await anchorDay(dir, "2026-07-20", confirmed);
    observe(dir, OBS_D2, 1_784_815_200);
    await anchorDay(dir, "2026-07-21", confirmed);

    // Anchoring the same or an earlier date is refused.
    observe(dir, utf8ToBytes("x"), 1_784_900_000);
    await assert.rejects(() => anchorDay(dir, "2026-07-20", confirmed), /already anchored/);
    await assert.rejects(() => anchorDay(dir, "2026-07-19", confirmed), /append-only/);

    // An operator who edits an already-anchored day on disk is caught by the audit
    // and by every verifier, even for untouched observations.
    const dayPath = join(dir, "days", "2026-07-20", "collection.json");
    const day = JSON.parse(readFileSync(dayPath, "utf8"));
    day.entries[0].fingerprint.context.timestamp += 1; // one field, one unit
    writeFileSync(dayPath, JSON.stringify(day));

    const audit = auditLocal(dir);
    assert.ok(!audit.ok, "audit must catch the rewrite");

    const r = query(dir, index.pubkey, "2026-07-21", OBS_D2);
    assert.equal(r.status, "REJECTED");
    assert.match(r.reason, /chain is broken/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
