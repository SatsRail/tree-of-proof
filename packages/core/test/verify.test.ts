import test from "node:test";
import assert from "node:assert/strict";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { makeContext } from "../src/context.ts";
import { createFingerprint, generateSecretKey, publicKey } from "../src/fingerprint.ts";
import { buildCollection, leafInclusionProof } from "../src/collection.ts";
import { verifyObservation, type LeafRecord } from "../src/verify.ts";
import { type ResolvedAnchor } from "../src/anchor.ts";

const DATE = "2026-07-22";
const CATEGORY = "weather/reykjavik";

function fixture() {
  const sk = generateSecretKey();
  const observations = [
    { wind: 7.2, tempC: 3.1, hPa: 1011, at: 1_753_000_060 },
    { wind: 6.8, tempC: 3.4, hPa: 1012, at: 1_753_003_660 },
    { wind: 5.1, tempC: 4.0, hPa: 1013, at: 1_753_007_260 },
  ];
  const data = observations.map((o) => utf8ToBytes(JSON.stringify(o)));
  const fps = observations.map((o, i) =>
    createFingerprint(data[i]!, makeContext(CATEGORY, o.at), sk),
  );
  const collection = buildCollection(fps, CATEGORY, DATE, sk);

  const index = 1;
  const record: LeafRecord = {
    fingerprint: fps[index]!,
    inclusionProof: leafInclusionProof(collection, index),
    collection: {
      category: CATEGORY,
      date: DATE,
      root: collection.root,
      sig: collection.sig,
      pubkey: collection.pubkey,
    },
  };
  const anchor: ResolvedAnchor = {
    root: collection.root,
    status: "CONFIRMED",
    blockHeight: 907_123,
    blockTime: 1_753_050_000,
  };
  return { sk, pubkey: publicKey(sk), datum: data[index]!, record, anchor };
}

test("a well-formed, anchored observation returns VERIFIED", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: DATE,
    datum: f.datum,
    record: f.record,
    anchor: f.anchor,
  });
  assert.equal(res.status, "VERIFIED", res.reason);
  assert.equal(res.details.blockHeight, 907_123);
});

test("a tampered observation returns REJECTED (hash invalid)", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: DATE,
    datum: utf8ToBytes(JSON.stringify({ wind: 99.9, tempC: 3.4, hPa: 1012, at: 1_753_003_660 })),
    record: f.record,
    anchor: f.anchor,
  });
  assert.equal(res.status, "REJECTED");
  assert.match(res.reason, /hash invalid/);
});

test("no record for the key/date returns ABSENT", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: DATE,
    datum: f.datum,
    record: null,
    anchor: null,
  });
  assert.equal(res.status, "ABSENT");
});

test("querying a different date returns ABSENT", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: "2026-07-23",
    datum: f.datum,
    record: f.record,
    anchor: f.anchor,
  });
  assert.equal(res.status, "ABSENT");
});

test("querying a different public key returns ABSENT", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: publicKey(generateSecretKey()),
    queryDate: DATE,
    datum: f.datum,
    record: f.record,
    anchor: f.anchor,
  });
  assert.equal(res.status, "ABSENT");
});

test("a not-yet-confirmed anchor returns PENDING", () => {
  const f = fixture();
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: DATE,
    datum: f.datum,
    record: f.record,
    anchor: null,
  });
  assert.equal(res.status, "PENDING");
});

test("an anchor for a different root returns REJECTED", () => {
  const f = fixture();
  const wrongAnchor: ResolvedAnchor = {
    root: utf8ToBytes("not-the-root-padded-to-len").slice(0, 32),
    status: "CONFIRMED",
    blockHeight: 1,
    blockTime: 1,
  };
  const res = verifyObservation({
    queryPubkey: f.pubkey,
    queryDate: DATE,
    datum: f.datum,
    record: f.record,
    anchor: wrongAnchor,
  });
  assert.equal(res.status, "REJECTED");
  assert.match(res.reason, /different root/);
});
