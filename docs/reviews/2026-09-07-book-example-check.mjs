// Read-only audit of the published example used by the companion book.
// No keys, calendar calls, dataset writes, or anchoring operations.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { read } from '@lacrypta/typescript-opentimestamps';
import { auditBranch } from '../../packages/core/src/branch.ts';
import { hydrateGenesis, hydrateDay, resolveBranchQuery } from '../../packages/core/src/dataset.ts';
const root = fileURLToPath(new URL('../../', import.meta.url));
const json = p => JSON.parse(readFileSync(resolve(root,p),'utf8'));
const branches = {};
const proofs = [];
function leaves(tree, result = []) {
  for (const leaf of tree.leaves.values()) result.push(leaf.type);
  for (const [,child] of tree.edges.entries()) leaves(child,result);
  return result;
}
for (const name of ['oracle-a','oracle-b','weather']) {
  const dir = `examples/${name}`;
  const branch = json(`${dir}/branch.json`);
  const days = branch.anchors.map(a=>json(`${dir}/days/${a.date}/collection.json`));
  const audit = auditBranch(hydrateGenesis(branch.genesis),days.map(hydrateDay));
  assert.equal(audit.ok,true,`${name}: local history`);
  branches[name]={linksVerified:audit.linksVerified};
  const anchors=[['genesis',branch.genesisAnchor],...branch.anchors.map(a=>[a.date,json(`${dir}/days/${a.date}/anchor.json`)])];
  for(const [label,anchor] of anchors) {
    const ts=read(new Uint8Array(Buffer.from(anchor.proof,'base64')));
    assert.equal(ts.fileHash.algorithm,'sha256');
    assert.equal(Buffer.from(ts.fileHash.value).toString('hex'),anchor.root);
    proofs.push({branch:name,record:label,cachedStatus:anchor.resolved?.status,mock:anchor.mock,attestationTypes:leaves(ts.tree)});
  }
}
const dir='examples/oracle-a';
const branch=json(`${dir}/branch.json`);
const days=branch.anchors.map(a=>json(`${dir}/days/${a.date}/collection.json`));
const anchor=json(`${dir}/days/2026-07-22/anchor.json`);
const bytes=new Uint8Array(Buffer.from(json(`${dir}/days/2026-07-22/observations.json`)[0].datumB64,'base64'));
const datum=JSON.parse(Buffer.from(bytes).toString('utf8'));
const q={branch,days,anchor,queryPubkeyHex:branch.genesis.pubkey,queryDate:'2026-07-22',observation:bytes};
const original=resolveBranchQuery(q);
assert.equal(original.status,'PENDING');
const altered={...datum,windMs:datum.windMs/3.6};
const changed=resolveBranchQuery({...q,observation:new Uint8Array(Buffer.from(JSON.stringify(altered)))});
assert.equal(changed.status,'REJECTED');
const rewritten=structuredClone(days);
rewritten[0].entries.find(e=>e.kind==='fingerprint').fingerprint.commitment='00'.repeat(32);
const rewriteAudit=auditBranch(hydrateGenesis(branch.genesis),rewritten.map(hydrateDay));
assert.equal(rewriteAudit.ok,false);
const dropped=auditBranch(hydrateGenesis(branch.genesis),days.slice(1).map(hydrateDay));
assert.equal(dropped.ok,false);
const disclosure=days[1].entries.find(e=>e.kind==='selfdesc')?.selfDescription.schema;
assert.match(disclosure,/day 1 committed km\/h/);
// Probe a material boundary: this pure resolver trusts the cached resolution.
// This is a negative result, not confirmation of an on-chain proof.
const forgedCache={...structuredClone(anchor),resolved:{status:'CONFIRMED',blockHeight:1}};
const cacheTrust=resolveBranchQuery({...q,anchor:forgedCache});
const result={scope:'Local signatures/history, supplied-byte mismatch, OTS file-hash binding, and cache-trust probe. No Bitcoin chain verification.',branches,proofs,record:datum,laterDisclosure:disclosure,originalQuery:original.status,alteredBytesQuery:changed.status,rewriteRejected:!rewriteAudit.ok,dropRejected:!dropped.ok,forgedConfirmedCacheResult:cacheTrust.status};
console.log(JSON.stringify(result,null,2));
