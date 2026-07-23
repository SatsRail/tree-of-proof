#!/usr/bin/env -S node
/**
 * Tree of Proof oracle CLI (appendix §10.1–2).
 *
 *   init     initialize an oracle (key + category) in a data directory
 *   observe  sign one observation and queue it for the day
 *   anchor   build & sign the day's Merkle root and anchor it
 *   show     print the oracle's published state
 *   verify   run the §10 verifier against the published dataset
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
  resolveDatasetQuery,
} from "@top/core";
import { MockAnchor, OpenTimestampsAnchor, type AnchorProvider } from "@top/anchor-ots";
import * as store from "./store.ts";
import { initOracle, observe, anchorDay } from "./oracle.ts";
import { fetchReykjavikWeather, textReading } from "./observe.ts";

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
        },
      });
      const dir = requireDir(values.dir);
      const sk = values.key ? hexToBytes(values.key) : generateSecretKey();
      const index = initOracle(dir, sk, values.category!);
      console.log(`initialized oracle in ${dir}`);
      console.log(`  category: ${index.category}`);
      console.log(`  pubkey:   ${index.pubkey}`);
      if (!values.key) console.log(`  secret:   ${bytesToHex(sk)} (saved to ${store.keyPath(dir)})`);
      break;
    }

    case "observe": {
      const { values } = parseArgs({
        args: argv,
        options: {
          dir: { type: "string" },
          weather: { type: "boolean", default: false },
          text: { type: "string" },
          json: { type: "string" },
          time: { type: "string" },
        },
      });
      const dir = requireDir(values.dir);
      const timestamp = values.time ? Number(values.time) : nowUnix();

      let reading;
      if (values.weather) reading = await fetchReykjavikWeather();
      else if (values.json) reading = { datum: utf8ToBytes(values.json), summary: values.json.slice(0, 60) };
      else if (values.text) reading = textReading(values.text);
      else throw new Error("observe: pass --weather, --json '<data>', or --text '<data>'");

      const fp = observe(dir, reading.datum, timestamp);
      console.log(`observed: ${reading.summary}`);
      console.log(`  commitment: ${bytesToHex(fp.commitment)}`);
      console.log(`  queued for the next anchor`);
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

      let provider: AnchorProvider;
      if (values.ots) {
        provider = new OpenTimestampsAnchor();
      } else if (values["mock-pending"]) {
        provider = new MockAnchor({ confirmed: false });
      } else {
        // Default: a confirmed MOCK anchor so the offline demo verifies. Not a real anchor.
        provider = new MockAnchor({
          confirmed: true,
          blockHeight: values.height ? Number(values.height) : 900_000,
          blockTime: values.btime ? Number(values.btime) : nowUnix(),
        });
      }

      const { collection, anchor } = await anchorDay(dir, date, provider);
      console.log(`anchored ${collection.leaves.length} observation(s) for ${date}`);
      console.log(`  root:   ${collection.root}`);
      console.log(`  anchor: ${anchor.resolved?.status}${anchor.mock ? " (MOCK — not a real Bitcoin anchor)" : ""}`);
      if (anchor.resolved?.blockHeight) console.log(`  block:  ${anchor.resolved.blockHeight}`);
      break;
    }

    case "show": {
      const { values } = parseArgs({ args: argv, options: { dir: { type: "string" } } });
      const dir = requireDir(values.dir);
      const index = store.loadIndex(dir);
      if (!index) throw new Error("oracle not initialized");
      console.log(`category: ${index.category}`);
      console.log(`pubkey:   ${index.pubkey}`);
      console.log(`days:     ${index.days.length ? index.days.join(", ") : "(none anchored)"}`);
      const pending = store.loadPending(dir);
      console.log(`pending:  ${pending.length} observation(s) awaiting anchor`);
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
      const result = resolveDatasetQuery({
        collection: store.loadCollection(dir, values.date),
        anchor: store.loadAnchor(dir, values.date),
        queryPubkeyHex: values.pubkey,
        queryDate: values.date,
        observation: utf8ToBytes(values.observation),
      });
      console.log(`${result.status}: ${result.reason}`);
      if (result.details.blockHeight) console.log(`  block ${result.details.blockHeight}`);
      process.exitCode = result.status === "VERIFIED" ? 0 : 1;
      break;
    }

    default:
      console.log("usage: cli.ts <init|observe|anchor|show|verify> [options]");
      process.exitCode = 2;
  }
}

main().catch((err: unknown) => {
  console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
