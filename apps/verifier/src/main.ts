/**
 * Verifier controller (appendix §10.3 + §2b navigation).
 *
 * Everything here is browser-side. It reads a GROVE (a registry mapping genesis
 * hashes to URLs — a map, not the territory; ADR 0003), lets the reader pick a
 * branch, and runs `resolveBranchQuery` from `@top/core` — the same decision
 * procedure the oracle CLI and the tests use. No verification logic lives in
 * this file; it only wires the DOM to the core.
 *
 * Navigation honesty (§2b): for the selected branch this page also reports the
 * bilateral attestation — whether the branch's genesis names a parent AND that
 * parent's latest index leaf lists it back. A parent that lists a child whose
 * genesis does not point back is shown for what it is: a text reference, not an
 * attested child. The grove is only used to FIND branches; every claim shown is
 * recomputed from the branches' own signed chains.
 */

import {
  resolveBranchQuery,
  base64ToBytes,
  utf8ToBytes,
  bytesToHex,
  hydrateGenesis,
  hydrateDay,
  latestSelfDescription,
  latestIndex,
  checkAttestation,
  genesisHash,
  type OracleIndex,
  type PublishedBranch,
  type PublishedDay,
  type PublishedAnchor,
  type PublishedGrove,
  type VerifyResult,
} from "@top/core";

const BASE = import.meta.env.BASE_URL;
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const els = {
  branch: $<HTMLSelectElement>("branch"),
  mapline: $<HTMLDivElement>("mapline"),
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
  const res = await fetch(`${BASE}data/${path}`);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

interface LoadedBranch {
  url: string;
  index: OracleIndex;
  branch: PublishedBranch;
  days: PublishedDay[];
}

let grove: PublishedGrove | null = null;
let current: LoadedBranch | null = null;

async function loadBranch(url: string): Promise<LoadedBranch | null> {
  const [index, branch] = await Promise.all([
    getJson<OracleIndex>(`${url}index.json`),
    getJson<PublishedBranch>(`${url}branch.json`),
  ]);
  if (!index || !branch) return null;
  const days = (
    await Promise.all(index.days.map((d) => getJson<PublishedDay>(`${url}days/${d}/collection.json`)))
  ).filter((d): d is PublishedDay => d !== null);
  return { url, index, branch, days };
}

/** §2b relationship report for the selected branch, recomputed from chain data. */
async function describeMapPosition(sel: LoadedBranch): Promise<string> {
  const lines: string[] = [];
  const selGenesis = hydrateGenesis(sel.branch.genesis);
  const selDays = sel.days.map(hydrateDay);

  const sd = latestSelfDescription(selDays);
  if (sd) lines.push(`self-description: "${sd.category}" — ${sd.schema}`);

  // Child side: does this branch declare a parent, and does the parent list it back?
  const parentHashHex = sel.branch.genesis.parentGenesisHash;
  if (parentHashHex) {
    const parentRef = grove?.branches.find((b) => b.genesisHash === parentHashHex);
    const parent = parentRef ? await loadBranch(parentRef.url) : null;
    if (!parent) {
      lines.push(`declares parent ${parentHashHex.slice(0, 16)}… — not found in this grove`);
    } else {
      const check = checkAttestation(
        hydrateGenesis(parent.branch.genesis),
        latestIndex(parent.days.map(hydrateDay)),
        selGenesis,
        sd,
      );
      lines.push(
        check.bilateral
          ? `parent "${parentRef!.label}": bilateral attestation ✓ (child genesis points up, parent index points down)`
          : `parent "${parentRef!.label}": declared by this branch but NOT listed in the parent's index (one-sided)`,
      );
      if (check.labelContradiction) {
        lines.push(
          `⚠ parent's index labels this branch "${check.labelContradiction.indexLabel}" but its own signed self-description says "${check.labelContradiction.childCategory}" — the child's word wins`,
        );
      }
    }
  }

  // Parent side: does this branch publish an index, and do the children attest back?
  const idx = latestIndex(selDays);
  if (idx) {
    const selHash = genesisHash(selGenesis);
    for (const child of idx) {
      const childHex = bytesToHex(child.genesisHash);
      const ref = grove?.branches.find((b) => b.genesisHash === childHex);
      const childBranch = ref ? await loadBranch(ref.url) : null;
      if (!childBranch) {
        lines.push(`lists "${child.label}" (${childHex.slice(0, 12)}…) — not found in this grove`);
        continue;
      }
      const childGenesis = hydrateGenesis(childBranch.branch.genesis);
      const pointsBack =
        childGenesis.parentGenesisHash !== undefined &&
        bytesToHex(childGenesis.parentGenesisHash) === bytesToHex(selHash);
      lines.push(
        pointsBack
          ? `child "${child.label}": attested ✓ (its genesis names this branch)`
          : `child "${child.label}": listed, but its genesis does NOT point back — a text reference, not an attested child`,
      );
    }
  }

  return lines.join("\n");
}

async function loadDayPrefill(date: string): Promise<void> {
  els.prefill.innerHTML = '<option value="">— pick one —</option>';
  if (!current) return;
  const observations = await getJson<{ datumB64: string }[]>(
    `${current.url}days/${date}/observations.json`,
  );
  els.observation.value = "";
  if (!observations || observations.length === 0) return;
  observations.forEach((o, i) => {
    const text = decoder.decode(base64ToBytes(o.datumB64));
    const opt = document.createElement("option");
    opt.value = text;
    opt.textContent = `#${i + 1} — ${text.slice(0, 48)}${text.length > 48 ? "…" : ""}`;
    els.prefill.appendChild(opt);
  });
  if (observations[0]) els.observation.value = decoder.decode(base64ToBytes(observations[0].datumB64));
}

async function selectBranch(url: string): Promise<void> {
  current = await loadBranch(url);
  els.result.className = "";
  if (!current) {
    els.mapline.textContent = "branch could not be loaded from the grove URL";
    return;
  }
  els.pubkey.value = current.index.pubkey;
  els.date.innerHTML = "";
  for (const day of current.index.days) {
    const opt = document.createElement("option");
    opt.value = day;
    opt.textContent = day;
    els.date.appendChild(opt);
  }
  const latest = current.index.days[current.index.days.length - 1];
  if (latest) {
    els.date.value = latest;
    await loadDayPrefill(latest);
  }
  els.mapline.textContent = await describeMapPosition(current);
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
  if (!current) return;
  const date = els.date.value;
  const anchor = await getJson<PublishedAnchor>(`${current.url}days/${date}/anchor.json`);
  const result = resolveBranchQuery({
    branch: current.branch,
    days: current.days.filter((d) => d.date <= date),
    anchor,
    queryPubkeyHex: els.pubkey.value.trim(),
    queryDate: date,
    observation: utf8ToBytes(els.observation.value),
  });
  render(result, anchor);
}

async function init(): Promise<void> {
  grove = await getJson<PublishedGrove>("grove.json");
  if (!grove) {
    els.mapline.textContent = "no grove found at data/grove.json";
    return;
  }
  els.branch.innerHTML = "";
  for (const b of grove.branches) {
    const opt = document.createElement("option");
    opt.value = b.url;
    opt.textContent = `${b.label} — ${b.genesisHash.slice(0, 12)}…`;
    els.branch.appendChild(opt);
  }

  els.branch.addEventListener("change", () => void selectBranch(els.branch.value));
  els.date.addEventListener("change", () => void loadDayPrefill(els.date.value));
  els.prefill.addEventListener("change", () => {
    if (els.prefill.value) els.observation.value = els.prefill.value;
  });
  els.verify.addEventListener("click", () => void verify());

  // Start on the first observation-carrying branch listed after the category root.
  const start = grove.branches.find((b) => b.label.includes("open-meteo")) ?? grove.branches[0];
  if (start) {
    els.branch.value = start.url;
    await selectBranch(start.url);
  }
}

void init();
