/**
 * Verifier controller (appendix §10.3).
 *
 * Everything here is browser-side. It fetches the oracle's published dataset (the
 * §1 availability layer) and runs `resolveBranchQuery` from `@top/core` — the same
 * decision procedure the oracle CLI and the tests use. No verification logic lives
 * in this file; it only wires the DOM to the core.
 *
 * On every query the core re-audits the WHOLE chain in the browser: the genesis
 * proof of possession, every link signature, and every RFC 6962 consistency proof
 * up to the queried date. "An agent in an audit walks the chain."
 */

import {
  resolveBranchQuery,
  base64ToBytes,
  utf8ToBytes,
  type OracleIndex,
  type PublishedBranch,
  type PublishedDay,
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
  chain: $<HTMLDivElement>("chain"),
  anchorNote: $<HTMLParagraphElement>("anchor-note"),
};

const decoder = new TextDecoder("utf-8");

async function getJson<T>(path: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

let index: OracleIndex | null = null;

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

  const links = result.details.linksVerified;
  els.chain.textContent =
    links === undefined
      ? ""
      : result.status === "REJECTED" && result.reason.includes("chain is broken")
        ? `⛓ chain audit FAILED after ${links} verified link(s)`
        : `⛓ chain audited in this browser: genesis → ${links} link(s), every signature and consistency proof checked`;

  els.anchorNote.textContent = anchor?.mock
    ? "⚠ This dataset uses a MOCK anchor — not a real Bitcoin timestamp. Re-run the oracle with `anchor --ots` for a real OpenTimestamps proof."
    : anchor && anchor.resolved?.status !== "CONFIRMED"
      ? "⏳ Real OpenTimestamps proof, waiting for its Bitcoin attestation. Run `oracle upgrade` once the calendar has anchored (typically a few hours), then republish."
      : "";
}

async function verify(): Promise<void> {
  const date = els.date.value;
  const dates = (index?.days ?? []).filter((d) => d <= date);
  const [branch, anchor, ...days] = await Promise.all([
    getJson<PublishedBranch>("data/branch.json"),
    getJson<PublishedAnchor>(`data/days/${date}/anchor.json`),
    ...dates.map((d) => getJson<PublishedDay>(`data/days/${d}/collection.json`)),
  ]);
  const result = resolveBranchQuery({
    branch,
    days: days.filter((d): d is PublishedDay => d !== null),
    anchor,
    queryPubkeyHex: els.pubkey.value.trim(),
    queryDate: date,
    observation: utf8ToBytes(els.observation.value),
  });
  render(result, anchor);
}

async function init(): Promise<void> {
  index = await getJson<OracleIndex>("data/index.json");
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
  const latest = index.days[index.days.length - 1];
  if (latest) {
    els.date.value = latest;
    await loadDayPrefill(latest);
  }

  els.date.addEventListener("change", () => void loadDayPrefill(els.date.value));
  els.prefill.addEventListener("change", () => {
    if (els.prefill.value) els.observation.value = els.prefill.value;
  });
  els.verify.addEventListener("click", () => void verify());
}

void init();
