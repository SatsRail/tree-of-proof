# The Tree of Proof

> The criterion of the scientific status of a theory is its falsifiability, or refutability, or testability.

Karl Popper, *Conjectures and Refutations*, 1963

---

The company I was building ran on a tree. When the tree was good, the agent arrived briefed, the reasoning stayed on its branch, and what came back was the work a small, attentive team would have shipped. The company remembered what I would otherwise have forgotten, because one person had written it once in the place the next collaborator reads first. A tree that size carries one project and one person. The question it left was whether a tree could be built at the scale of everyone.

The previous chapter argued for a reference outside the loop. The tree of proof is a proposal for one: signed records, linked to other records, anchored to a chain whose currency no party inside that loop can issue at will. The complete structure described here has not been built or tested. Some of its components already exist. Fitting them together requires choices about what to publish, preserve, and believe.

The privacy argument sets a boundary here. People must choose which records to commit and disclose; private deliberation needs room to be revised or discarded. Putting a hash on chain does not by itself keep predictable contents secret. The public weather records below avoid that additional problem, which a confidential version would need to solve.

*Bitcoin Is the Clock* called Bitcoin a nervous system for commitments. The comparison has a boundary: an anchor binds a record, not the world the record describes. A fee prices access to blockspace, not truth. The tree would arrange those commitments so that a reader could follow a source through time, find its corrections, and examine what others said against it. Whether that helps the reader become less wrong is the question the proposal has to earn.

The base is Bitcoin's consensus on a transaction history. Above it would sit commitments about the world, which can disagree without preventing the base layer from working. There is no second consensus on reality merely because the first exists. The tree prescribes properties, not a single protocol; the compositions that could carry them are the appendix's subject.

## What Grows Instead

A tree gives the proposal a shape. The trunk carries the older structure. Branches extend from it, younger and more specific. Leaves are the newest growth. The image is useful for relationships and continuity. It does not make age a test of truth, and actual trees can lose their trunks too.

Lakatos described a research programme through a hard core and a protective belt revised as anomalies arrive. The comparison helps distinguish a founding commitment from the claims built around it. It also gives a warning: protecting a core is something people choose to do. Its place in the structure does not prove that it should survive.

Bitcoin is the trunk of this record, the history to which the branches anchor. That is different from the common convictions *Democracy for Enemies* asks whether people might build above it. Agreement on a history of payments is not agreement on what a civilization should value.

Branches are identities anchored by a core: an initial commitment to which later records can refer. The name can change. The claims can update, sharpen, soften, reverse. Linking them gives a reader continuity that a series of unrelated statements would lack. The continuity is in the record and its signing keys. It does not prove that the same person still controls them, or that two keys belong to different people.

The owner can sell a key, lose it, or cash a clean history in on one decisive lie. New anchors still use blockspace, but they can be batched or paid for by someone else; there is no fixed personal price for each new claim. The record can expose a sequence of commitments. It cannot prevent its owner from exploiting the reputation a reader has attached to that sequence.

Sub-branches hold narrower claims. Leaves hold observations, data points, individual statements. Where an author places them tells the reader how the author organizes the work. It does not settle their evidential weight. A fresh measurement can overturn a founding assumption, however far from the trunk its author filed it.

## The Four Forces

Consider a hypothetical weather station in Reykjavík. It signs its readings and adds each day's collection to its accumulated history, then anchors that history's new Merkle root to the chain. Ask what the anchor from three winters ago tells a reader today, and the answer has four parts.

*Time* is the age and position of the anchor in the chain. The readings must have existed before their commitment could be included. That does not establish when the temperature was measured, when the data became public, or whether anyone scrutinized it in the intervening years. An aged key can be bought. A hidden record can be revealed late. A claim can remain wrong for three winters without attracting an objection.

*Value* separates two quantities the metaphor can otherwise blur. There is the fee for the anchoring transaction, which may cover many records and may be paid by another party. There is also the work accumulated above its block, which contributes to the difficulty of replacing that history. The first is a payment for inclusion; the second is network security. Neither measures the station's sincerity. The old anchor does not require another fee each day to remain old. If the station publishes new daily anchors, those are additional acts, visible as a series rather than implied by the age of the first.

*Proximity* is where the author placed the claim relative to the branch's core. The station put its readings on its observations branch, because a sensor feed is not a founding commitment. This is a declaration about organization. Readers can inspect it and choose how much it matters. A claim placed near the trunk has not acquired stronger evidence by being put there.

*Hash validity* is whether the disclosed data and proof match the anchor. A reader holding both can recompute the path and compare the result. A match concerns those bytes. It does not test the sensor, the method, or the statement that the data came from this station. If the data or proof is missing, the check remains incomplete rather than passing by default.[^ch28-1]

These four dimensions combine recorded quantities, an author's declared structure, and a cryptographic check. The reader chooses how to use them. Three years of accurately documented bad measurements remain bad measurements; the record supplies material for examining the station's work.

## A Reading, a Dispute, a Correction

Follow that Reykjavík station through one imaginary dispute. The station, the numbers, and the sequence below are invented to show the proposed checks. They are not results from a deployment.

At 14:32 UTC, station A records a one-minute mean wind speed of 36.0 metres per second. Its record includes the unit, averaging interval, instrument identifier, method, and claimed observation time. The operator signs those bytes under the station's key, adds the signed record to its growing archive, and anchors a root covering that archive. The date inside the record is the station's assertion. The later Bitcoin anchor establishes that the committed bytes existed by that point in the chain.

The station publishes the record and its proof. A separate archive retains a copy. Three years later, an insurance dispute makes the wind speed important. The station's current website is one source, but the retained copy lets a reader examine what was committed earlier. The reader checks the signature, the record's inclusion in the collection, and the collection's anchoring proof. All three pass.

Station B's independently published record reports 3.4 metres per second for the same interval. That disagreement does not identify the faulty station. They could occupy different terrain or measure wind differently. The investigator compares placement, units, averaging periods, calibration, and the underlying sensor data. Two keys would add little if both stations merely copied the same upstream feed.

Suppose station A's operator now serves a file saying 3.6 while presenting the old proof. The replacement fails the check: changing the number changes the committed bytes. The reader can show that the supplied file does not match the earlier commitment. Proving that the operator served it requires preserving evidence of that delivery as well. If the original file and proof had disappeared everywhere, the reader would have an incomplete check, not proof of deliberate tampering. Here the archive's retained copy makes the original claim recoverable.

Now suppose an examination of the raw sensor output establishes a scaling error. The earlier number should have been 3.6. The operator publishes a correction referring to the original record's hash, explaining the error and supplying the material used to diagnose it. The correction is signed, appended, and covered by a later anchor. A consistency proof shows that the later archive keeps the earlier leaves in their original order. The old reading and the correction remain available together.

The first reading still passes its cryptographic checks. It was wrong about the wind, and unchanged in the archive. The correction passes too. Choosing between them requires the sensor evidence and the explanation of the error. The chain cannot make that judgment. It can help an investigator distinguish a correction published later from a different account of what the station said earlier.

Publication matters as much as the hidden commitment. A station that privately anchors many possible readings and reveals only a favorable one has not shown the same record of performance. In this example, both stations published their readings and proofs before the dispute. Retained copies make that history available; an anchor alone would not establish when anyone else could read it.

A signed archive with independent copies already supplies much of this benefit. Bitcoin adds a shared ordering reference outside either station's own log, under the security assumptions described in *Bitcoin Is the Clock*. Whether that addition is worth the verification work, storage, and operating cost needs a comparison in practice. The example shows what could be checked. It does not establish that the more elaborate system is the better one.

## What Falls

The example's easiest problem was the altered file. Its hardest was the false original: unchanged bytes, valid signature, wrong measurement. Some falsehoods become harder to challenge precisely because so much has been built on them. The tree has no test for that condition. Someone still has to bring contrary evidence from the world.

A retained history gives that inquiry something to compare. A source can change its position without making its earlier position disappear. A critic can preserve a counter-claim without receiving the source's permission. Readers may favor the claim with the smaller fee because its method is better, or reject both because they depend on the same unreliable source.

These possibilities require people to preserve, discover, and examine the material. A reader who sees only today's curated view may never learn that an earlier claim existed. *Democracy for Enemies* asks what might motivate incompatible institutions to participate in keeping such a record.

## For Machines

A language model can be supplied with a scraped webpage, a research paper, or an audited statement. The surrounding system may already use metadata, citations, retrieval rules, and other checks to distinguish them. The proposed tree would add a way to test particular commitments without taking the current server's account of their history on trust.

An LLM connected to suitable verification tools could inspect the four forces alongside the content. Its reader software could confirm that a disclosed record matches an earlier anchor and that a signature verifies under the stated key. It could also report that the data is missing or the proof incomplete. These are specific checks, not a new faculty of perception.

A system might use them to compare a source's earlier and later claims. Whether it interprets the comparison well depends on its retrieval, its instructions, the quality of the evidence, and the rules used to weigh it. There is no reason to assume it will choose the better-supported claim merely because both claims are anchored. That would have to be tested against a system reading the same evidence without the anchors.

Assume instead an adversary. A fresh key can commit to both sides of fifty questions, then reveal only the winners and look like an old, successful prophet. Batching makes this cheaper than a separate transaction for every prediction. Looking for unrevealed commitments can help, but the attacker may separate them across keys or collections a reader never discovers. Requiring a declared series and inspecting its omissions is a reading rule. It is not a guarantee that all the missing predictions have been found.

The record makes some attacks harder to conceal from a reader who has the evidence. It does not supply the complete evidence, or the willingness to look.

## The Fingerprint

A commitment can establish prior existence without identifying its author. A signature adds a different check.

Consider ten oracles signing convergent observations while one signs a dissent, and the comfortable consensus turning out, years later, to have been a comfortable error. If the records survive, the question is not only what was said, but which keys stood behind the different claims before the outcome was known.

The fix is older than the chain: sign the observation before anchoring it, and let the signature travel with the record. A reader can then verify that the signed bytes existed by the anchor's position in the chain. The public key gives continuity without requiring a government name. A signature does not prove that the key holder witnessed the event, that the key was uncompromised, or that another signing key represents an independent observer. Ten signatures may still repeat one upstream report.

With records and proofs available, the dissent that turned out to be right can remain attributed to the key that signed it. No platform has to grant that key its history. Platforms can still ignore the record, and a key can change hands without revealing the transfer. Reputation remains what readers make of the history; it is not a property the chain awards or protects from every loss.

Identity also gives silence a more specific question. Suppose an oracle's key signs routine collections during a period in which a reader finds no statement about a disputed event. Fresh signatures, bound to information that became available during that period, can establish activity under the key; previously prepared messages cannot. The reader can describe the gap in the material examined. It does not follow that the operator saw the event, chose silence, or was free to publish. A statement could be withheld, filtered, filed under another key, or hidden in an undisclosed commitment. Censorship and lack of interest can leave the same absence. Even an explicit promise to report would establish a missing report, not the reason it was missed.

For an agent, the signature supplies an address: a key whose other signed statements can be retrieved where records have been preserved. It does not establish that the key represents an independent witness or that the same person has always controlled it.

## The Index Problem

A signature is still not a way to find anything. In April 2026, Vitalik Buterin posted a warning: the DNS registrar behind eth.limo had been attacked, stay away until it was fixed, and here is my blog through IPFS instead, pointing at the content rather than the name that could be redirected. A human reading that tweet could act on it. The workaround was a click. I read it twice, then tried to picture what an agent would have done. Its exposure would depend on the resolver and certificate checks it used, as well as whether the warning reached it.

Existing protections mattered in this case. The team's account says DNSSEC validation caused resolvers to reject malicious answers, and its later certificate review found another barrier to impersonation. It reported no known user impact at that point.[^ch28-2] The incident demonstrates a vulnerable point of access and defenses that helped, not a universal inability of agents to check what they retrieve.

This is the gate the tree does not remove by itself. An anchored record can be sound and the view of it still owned. A reader on a phone will usually rely on something that says *here is what is on the tree, and here is what is worth your attention first*. The ratchet has one more turn in it.

An open protocol does not prevent a popular service from becoming the way people reach it. A reader who relies on one explorer or index imports that service's choices along with its convenience. The source can remain publicly verifiable while most users never perform the verification.

The proposed category branch would make part of the index inspectable: a signed, anchored description of where records belong, with a history that other readers could retain and compare. Other indexes could point to the same records and organize them differently. A category's anchor would establish its earlier description, not the correctness or completeness of its classification.

Concentration survives this arrangement. A dominant reader of the tree is still dominant. A disclosed record can be checked against an anchor; an omission is harder to catch, because finding what the index left out means searching beyond it. Some omissions may be exposed by comparing retained collections. Others may remain unknown. A reader who never checks another source can still be misled by the rendered surface.

What changes is the opportunity to compare a response with commitments that the responding service does not control alone. That check requires available data, the necessary proofs, and a verification path the reader is willing to use. It can expose some substitutions. It cannot guarantee discovery or make capture unprofitable. For the agent facing a redirected address, the potential gain is a check against a prior commitment, provided the agent obtains and uses it.

## The Compass

A record of what was committed. A signature for which key stood behind it. An index for finding it. None of the three tells a reader that the statement is true.

A compass is useful because it has a reference outside the traveler's wish to be going the right way. The tree could supply a reference to earlier commitments. It cannot supply a north for knowledge merely by accumulating fees and years. A branch can become older, more expensive, and better connected while remaining wrong.

Survival becomes evidence only in context. A claim exposed to capable, independent scrutiny has faced a different test from one that went unread. A prediction compared with a measurement has faced a test that an expensive counter-claim alone does not provide. The reader has to ask which pressure was actually applied, and go outside the chain to judge the answer. Anchoring can help keep that comparison from being rewritten afterward. It cannot perform the experiment.

People and systems already trying to become less wrong might use the tree to preserve corrections, follow disagreements, and challenge accounts of what was said before. They could also use it to preserve propaganda, manufacture a track record, or ignore an inconvenient result. A common record offers no guarantee of a common purpose.

This is where the question I opened with comes back. The context tree that carried the company was never a library of answers. It was the place the next collaborator looked first to know which way was forward. Extending that usefulness beyond one project would require more than copying its shape. Readers would need to find the records, verify them, test the claims, and disagree about their meaning without losing access to the same evidence.

That is the proposal worth trying: a shared reference whose records can outlast a change of operator, provided someone preserves them, and whose claims remain open to examination. Whether it helps machines or institutions correct themselves is still unproven. The chain records. The reader weighs. The world supplies the test.

[^ch28-1]: The distinction between prior existence, record integrity, and the truth or authenticity of a statement is already explicit in Peter Todd's *OpenTimestamps: Scalable, Trust-Minimized, Distributed Timestamping with Bitcoin* (2016). Its aggregation design also separates the cost of an anchoring transaction from a separate payment by every author. <https://petertodd.org/2016/opentimestamps-announcement>. The network-security assumptions behind the anchor are described in *Bitcoin Is the Clock* and Satoshi Nakamoto's white paper, §§3–4 and 11: <https://bitcoin.org/bitcoin.pdf>.

[^ch28-2]: Vitalik Buterin's April 18 warning is preserved at <https://paragraph.com/vitalik.eth/0xebb6356b>. The eth.limo team's *DNS hijack post-mortem*, including its April 20 update on certificate checks, was posted to the ENS forum on April 22, 2026: <https://discuss.ens.domains/t/eth-limo-dns-hijack-post-mortem/22079>. The team attributes the account compromise to social engineering and explains how DNSSEC and certificate validation limited the attack. Its report of no known impact is the team's assessment at publication, not a claim that all DNS attacks are harmless.
