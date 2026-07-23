#!/usr/bin/env -S node
/**
 * Tree of Proof oracle CLI (appendix §10.1–2).
 *
 *   init     create the branch: key, genesis (proof of possession), genesis anchor
 *   observe  sign one observation and queue it for the next anchor
 *   anchor   extend the chain: batch pending observations + summary, sign, anchor
 *   upgrade  upgrade pending OpenTimestamps proofs to Bitcoin-attested ones
 *   audit    walk the whole chain back to the genesis, the way a stranger would
 *   show     print the oracle's published state
 *   verify   run the §10 verifier against the published dataset
 *
 * Anchoring defaults to a MOCK provider (offline, loudly labeled). Pass --ots for
 * real OpenTimestamps anchoring.
 *
 * Run with Node ≥ 23.6 (TypeScript sources run directly):
 *   node apps/oracle/src/cli.ts <command> [options]
 */

import { parseArgs } from "node:util";
import {
  generateSecretKey,
  hexToBytes,
  bytesToHex,
  utf8ToBytes,
  resolveBranchQuery,
} from "@top/core";
import { MockAnchor, OpenTimestampsAnchor, type AnchorProvider } from "@top/anchor-ots";
import * as store from "./store.ts";
import {
  initOracle,
  observe,
  anchorDay,
  upgradeAnchors,
  auditLocal,
  describe,
  indexChildren,
} from "./oracle.ts";
import { fetchReykjavikWeather, fetchReykjavikWeatherMetNo, textReading } from "./observe.ts";

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowUnix(): number {
  return Math.floor(Date.now() / 1000);
}

function requireDir(dir: string | undefined): string {
  if (!dir) throw new Error("--dir is required");
  return dir;
}

function pickProvider(values: {
  ots?: boolean;
  "mock-pending"?: boolean;
  height?: string;
  btime?: string;
}): AnchorProvider {
  if (values.ots) return new OpenTimestampsAnchor();
  if (values["mock-pending"]) return new MockAnchor({ confirmed: false });
  return new MockAnchor({
    confirmed: true,
    blockHeight: values.height ? Number(values.height) : 900_000,
    blockTime: values.btime ? Number(values.btime) : nowUnix(),
  });
}

async function main(): Promise<void> {
  const command = process.argv[2];
  const argv = process.argv.slice(3);

  switch (command) {
    case "init": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          category: { type: "string", default: "weather/reykjavik" },
          key: { type: "string" },
          parent: { type: "string" },
          ots: { type: "boolean", default: false },
          "mock-pending": { type: "boolean", default: false },
          height: { type: "string" },
          btime: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      const sk = values.key ? hexToBytes(values.key) : generateSecretKey();
      const { index, branch } = await initOracle(
        dir,
        sk,
        values.category!,
        pickProvider(values),
        values.parent ? hexToBytes(values.parent) : undefined,
      );
      console.log(`initialized branch in ${dir}`);
      console.log(`  category:     ${index.category}`);
      console.log(`  pubkey:       ${index.pubkey}`);
      console.log(`  genesis hash: ${branch.genesisHash}`);
      console.log(
        `  genesis anchor: ${branch.genesisAnchor?.resolved?.status}${branch.genesisAnchor?.mock ? " (MOCK — not a real Bitcoin anchor)" : " (OpenTimestamps)"}`,
      );
      if (values.parent) console.log(`  parent:       ${values.parent} (child half of the bilateral attestation)`);
      if (!values.key) console.log(`  secret key saved to ${store.keyPath(dir)} — BACK IT UP; it is gitignored`);
      break;
    }

    case "observe": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          weather: { type: "boolean", default: false },
          source: { type: "string", default: "open-meteo" },
          text: { type: "string" },
          json: { type: "string" },
          time: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      const timestamp = values.time ? Number(values.time) : nowUnix();

      let reading;
      if (values.weather) {
        if (values.source === "met-no") reading = await fetchReykjavikWeatherMetNo();
        else if (values.source === "open-meteo") reading = await fetchReykjavikWeather();
        else throw new Error(`observe: unknown --source ${values.source} (open-meteo | met-no)`);
      } else if (values.json) reading = { datum: utf8ToBytes(values.json), summary: values.json.slice(0, 60) };
      else if (values.text) reading = textReading(values.text);
      else throw new Error("observe: pass --weather [--source met-no], --json '<data>', or --text '<data>'");

      const fp = observe(dir, reading.datum, timestamp);
      console.log(`observed: ${reading.summary}`);
      console.log(`  commitment: ${bytesToHex(fp.commitment)}`);
      console.log(`  queued for the next anchor`);
      break;
    }

    case "describe": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          schema: { type: "string" },
          peers: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      if (!values.schema) throw new Error("describe: --schema '<what leaves look like>' is required");
      const peers = values.peers ? values.peers.split(",").map((s) => s.trim()) : [];
      describe(dir, values.schema, peers);
      console.log("self-description queued for the next anchor (§2b: the authority)");
      break;
    }

    case "index": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          children: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      if (!values.children) throw new Error("index: --children <dir1,dir2,...> is required");
      const childDirs = values.children.split(",").map((s) => s.trim());
      indexChildren(dir, childDirs);
      console.log(`index leaf queued cataloging ${childDirs.length} child branch(es) (§2b: the cache)`);
      console.log("  a listed child is attested only if its genesis points back to this branch");
      break;
    }

    case "anchor": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          date: { type: "string" },
          ots: { type: "boolean", default: false },
          "mock-pending": { type: "boolean", default: false },
          height: { type: "string" },
          btime: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      const date = values.date ?? todayUTC();
      const { day, anchor, leafCount } = await anchorDay(dir, date, pickProvider(values));
      console.log(`anchored extension ${date} (${day.entries.length} new entries, log now ${leafCount} leaves)`);
      console.log(`  root:      ${day.root}`);
      console.log(`  prev root: ${day.prevRoot}`);
      console.log(
        `  anchor:    ${anchor.resolved?.status}${anchor.mock ? " (MOCK — not a real Bitcoin anchor)" : " (OpenTimestamps)"}`,
      );
      if (anchor.resolved?.blockHeight) console.log(`  block:     ${anchor.resolved.blockHeight}`);
      break;
    }

    case "upgrade": {
      const { values } = parseArgs({ args: argv, options: { dir: { type: "string" } } });
      const dir = requireDir(values.dir);
      const reports = await upgradeAnchors(dir, new OpenTimestampsAnchor());
      for (const r of reports) {
        console.log(
          `${r.target}: ${r.before} -> ${r.after}${r.skipped ? ` (${r.skipped})` : ""}`,
        );
      }
      const stillPending = reports.some((r) => !r.skipped && r.after !== "CONFIRMED");
      if (stillPending) {
        console.log("some anchors are still awaiting a Bitcoin attestation — try again in a few hours");
        process.exitCode = 1;
      }
      break;
    }

    case "audit": {
      const { values } = parseArgs({ args: argv, options: { dir: { type: "string" } } });
      const dir = requireDir(values.dir);
      const audit = auditLocal(dir);
      console.log(`links verified: ${audit.linksVerified}`);
      if (audit.ok) console.log("chain OK: every link signature and consistency proof verifies back to the genesis");
      else {
        for (const f of audit.failures) console.log(`FAIL: ${f}`);
        process.exitCode = 1;
      }
      break;
    }

    case "show": {
      const { values } = parseArgs({ args: argv, options: { dir: { type: "string" } } });
      const dir = requireDir(values.dir);
      const index = store.loadIndex(dir);
      const branch = store.loadBranch(dir);
      if (!index || !branch) throw new Error("oracle not initialized");
      console.log(`category:     ${index.category}`);
      console.log(`pubkey:       ${index.pubkey}`);
      console.log(`genesis hash: ${index.genesisHash}`);
      console.log(
        `genesis anchor: ${branch.genesisAnchor?.resolved?.status ?? "none"}${branch.genesisAnchor?.mock ? " (MOCK)" : ""}`,
      );
      for (const a of branch.anchors) {
        const dayAnchor = store.loadAnchor(dir, a.date);
        console.log(
          `  ${a.date}  root ${a.root.slice(0, 16)}…  leaves ${a.leafCount}  anchor ${dayAnchor?.resolved?.status ?? "?"}${dayAnchor?.mock ? " (MOCK)" : ""}`,
        );
      }
      const pending = store.loadPending(dir);
      console.log(`pending: ${pending.length} observation(s) awaiting anchor`);
      break;
    }

    case "verify": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          pubkey: { type: "string" },
          date: { type: "string" },
          observation: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      if (!values.pubkey || !values.date || values.observation === undefined) {
        throw new Error("verify: --pubkey, --date and --observation are required");
      }
      const result = resolveBranchQuery({
        branch: store.loadBranch(dir),
        days: store.loadAllDays(dir).filter((d) => d.date <= values.date!),
        anchor: store.loadAnchor(dir, values.date),
        queryPubkeyHex: values.pubkey,
        queryDate: values.date,
        observation: utf8ToBytes(values.observation),
      });
      console.log(`${result.status}: ${result.reason}`);
      if (result.details.linksVerified !== undefined) {
        console.log(`  chain links verified: ${result.details.linksVerified}`);
      }
      if (result.details.blockHeight) console.log(`  block ${result.details.blockHeight}`);
      process.exitCode = result.status === "VERIFIED" ? 0 : 1;
      break;
    }

    default:
      console.log("usage: cli.ts <init|observe|describe|index|anchor|upgrade|audit|show|verify> [options]");
      process.exitCode = 2;
  }
}

main().catch((err: unknown) => {
  console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
