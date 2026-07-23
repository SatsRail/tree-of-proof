import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bytesToHex, utf8ToBytes, resolveDatasetQuery } from "@top/core";
import { MockAnchor } from "@top/anchor-ots";
import { initOracle, observe, anchorDay } from "../src/oracle.ts";
import * as store from "../src/store.ts";

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "top-oracle-"));
}

test("init -> observe -> anchor -> verify yields VERIFIED / REJECTED / ABSENT", async () => {
  const dir = tmp();
  try {
    const sk = new Uint8Array(32).fill(3);
    const index = initOracle(dir, sk, "weather/reykjavik");

    const obs = utf8ToBytes(JSON.stringify({ tempC: 3.1, windMs: 7.2, hPa: 1011, at: "2026-07-20T12:00Z" }));
    observe(dir, obs, 1_784_728_800);
    observe(dir, utf8ToBytes(JSON.stringify({ tempC: 4.0, at: "2026-07-20T18:00Z" })), 1_784_750_400);

    const { collection, anchor } = await anchorDay(
      dir,
      "2026-07-20",
      new MockAnchor({ confirmed: true, blockHeight: 905_123, blockTime: 1_784_760_000 }),
    );
    assert.equal(collection.leaves.length, 2);
    assert.equal(anchor.mock, true);
    assert.equal(anchor.resolved?.status, "CONFIRMED");

    const pk = index.pubkey;
    const loadedCollection = store.loadCollection(dir, "2026-07-20");
    const loadedAnchor = store.loadAnchor(dir, "2026-07-20");

    const verified = resolveDatasetQuery({
      collection: loadedCollection,
      anchor: loadedAnchor,
      queryPubkeyHex: pk,
      queryDate: "2026-07-20",
      observation: obs,
    });
    assert.equal(verified.status, "VERIFIED", verified.reason);
    assert.equal(verified.details.blockHeight, 905_123);

    const rejected = resolveDatasetQuery({
      collection: loadedCollection,
      anchor: loadedAnchor,
      queryPubkeyHex: pk,
      queryDate: "2026-07-20",
      observation: utf8ToBytes(JSON.stringify({ tempC: 99.9, windMs: 7.2, hPa: 1011, at: "2026-07-20T12:00Z" })),
    });
    assert.equal(rejected.status, "REJECTED");

    const absent = resolveDatasetQuery({
      collection: store.loadCollection(dir, "2026-07-21"),
      anchor: store.loadAnchor(dir, "2026-07-21"),
      queryPubkeyHex: pk,
      queryDate: "2026-07-21",
      observation: obs,
    });
    assert.equal(absent.status, "ABSENT");

    // A pending anchor (not yet confirmed) reads as PENDING.
    const pendingDir = tmp();
    try {
      const idx2 = initOracle(pendingDir, new Uint8Array(32).fill(5), "weather/reykjavik");
      observe(pendingDir, obs, 1_784_728_800);
      await anchorDay(pendingDir, "2026-07-20", new MockAnchor({ confirmed: false }));
      const pendingRes = resolveDatasetQuery({
        collection: store.loadCollection(pendingDir, "2026-07-20"),
        anchor: store.loadAnchor(pendingDir, "2026-07-20"),
        queryPubkeyHex: idx2.pubkey,
        queryDate: "2026-07-20",
        observation: obs,
      });
      assert.equal(pendingRes.status, "PENDING");
    } finally {
      rmSync(pendingDir, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// silence unused import in strict mode
void bytesToHex;
