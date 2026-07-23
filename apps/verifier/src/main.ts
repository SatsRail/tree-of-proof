/**
 * Verifier controller (appendix §10.3).
 *
 * Everything here is browser-side. It fetches the oracle's published dataset (the
 * §1 availability layer) and runs `resolveDatasetQuery` from `@top/core` — the same
 * decision procedure the oracle and the tests use. No verification logic lives in
 * this file; it only wires the DOM to the core.
 */

import {
  resolveDatasetQuery,
  base64ToBytes,
  utf8ToBytes,
  type OracleIndex,
  type PublishedCollection,
  type PublishedAnchor,
  type VerifyResult,
} from "@top/core";

const BASE = import.meta.env.BASE_URL;
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const els = {
  pubkey: $<HTMLInputElement>("pubkey"),
  date: $<HTMLSelectElement>("date"),
  prefill: $<HTMLSelectElement>("prefill"),
  observation: $<HTMLTextAreaElement>("observation"),
  verify: $<HTMLButtonElement>("verify"),
  result: $<HTMLDivElement>("result"),
  verdict: $<HTMLDivElement>("verdict"),
  reason: $<HTMLDivElement>("reason"),
  meta: $<HTMLDivElement>("meta"),
  anchorNote: $<HTMLParagraphElement>("anchor-note"),
};

const decoder = new TextDecoder("utf-8");

async function getJson<T>(path: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

async function loadDayPrefill(date: string): Promise<void> {
  els.prefill.innerHTML = '<option value="">— pick one —</option>';
  const observations = await getJson<{ datumB64: string }[]>(`data/days/${date}/observations.json`);
  if (!observations) return;
  observations.forEach((o, i) => {
    const text = decoder.decode(base64ToBytes(o.datumB64));
    const opt = document.createElement("option");
    opt.value = text;
    opt.textContent = `#${i + 1} — ${text.slice(0, 48)}${text.length > 48 ? "…" : ""}`;
    els.prefill.appendChild(opt);
  });
  // Prefill the first committed observation so the happy path is one click away.
  if (observations[0]) els.observation.value = decoder.decode(base64ToBytes(observations[0].datumB64));
}

function render(result: VerifyResult, anchor: PublishedAnchor | null): void {
  els.result.className = `show b-${result.status}`;
  els.verdict.className = `verdict v-${result.status}`;
  els.verdict.textContent = result.status;
  els.reason.textContent = result.reason;
  const bits: string[] = [];
  if (result.details.blockHeight) bits.push(`Bitcoin block ${result.details.blockHeight}`);
  if (result.details.root) bits.push(`root ${result.details.root.slice(0, 16)}…`);
  els.meta.textContent = bits.join("  ·  ");
  els.anchorNote.textContent = anchor?.mock
    ? "⚠ This demo dataset uses a MOCK anchor — not a real Bitcoin timestamp. Re-run the oracle with `anchor --ots` for a real OpenTimestamps proof."
    : "";
}

async function verify(): Promise<void> {
  const date = els.date.value;
  const [collection, anchor] = await Promise.all([
    getJson<PublishedCollection>(`data/days/${date}/collection.json`),
    getJson<PublishedAnchor>(`data/days/${date}/anchor.json`),
  ]);
  const result = resolveDatasetQuery({
    collection,
    anchor,
    queryPubkeyHex: els.pubkey.value.trim(),
    queryDate: date,
    observation: utf8ToBytes(els.observation.value),
  });
  render(result, anchor);
}

async function init(): Promise<void> {
  const index = await getJson<OracleIndex>("data/index.json");
  if (!index) {
    els.reason.textContent = "no dataset found at data/index.json";
    return;
  }
  els.pubkey.value = index.pubkey;
  els.date.innerHTML = "";
  for (const day of index.days) {
    const opt = document.createElement("option");
    opt.value = day;
    opt.textContent = day;
    els.date.appendChild(opt);
  }
  if (index.days[0]) await loadDayPrefill(index.days[0]);

  els.date.addEventListener("change", () => void loadDayPrefill(els.date.value));
  els.prefill.addEventListener("change", () => {
    if (els.prefill.value) els.observation.value = els.prefill.value;
  });
  els.verify.addEventListener("click", () => void verify());
}

void init();
