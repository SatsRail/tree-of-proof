# Appendix: The Implementation Sketch

> The whole of science is nothing more than a refinement of everyday thinking.

Albert Einstein, [“Physics and Reality”](https://doi.org/10.1016/S0016-0032(36)91047-5), *Journal of the Franklin Institute*, 1936

---

This appendix is for the reader asking: *could I build this?* It describes the proposed records, verification steps, and failure conditions in enough detail to begin testing them.

The present tense describes the design, not a deployed system. The components are established: proof of work, hash chains, public-key signatures, Merkle trees, and timestamping services. The contribution proposed here is their arrangement. A builder can revise that arrangement while testing whether it preserves the properties in §1.

---

## §1 Properties the substrate must carry

A candidate substrate for the Tree of Proof must support all of the following properties.

- **Persistence.** A publisher cannot replace an anchored commitment in the accepted history by editing its own files. Later blocks add work above the anchor; replacing that history requires a competing valid chain with sufficient accumulated work.
- **Verifiability without a referee.** Any party with the public inputs can check the signatures, commitments, and inclusion proofs against a chain they independently validate. These checks establish what was recorded. Evaluating the recorded claim requires evidence about the world.
- **Source binding.** Each committed observation is tied to a public key. An administrator cannot substitute a different key into its existing signatures. The key identifies the signer within the record; establishing a person's identity, authorship, or control of that key requires further evidence.
- **Selective disclosure.** The observation itself need not sit on chain. A commitment to the observation (a hash) does. The full datum can be revealed to the parties who need it and checked against the commitment. A plain hash of predictable data can be guessed. Confidential use needs a hiding commitment and controlled retrieval; this public-record walkthrough does not specify or validate that privacy layer. Publishing an unsalted content hash elsewhere would also expose predictable contents.
- **Space for counter-commitment.** A party that disagrees with a committed observation can commit their disagreement in the same substrate, at comparable cost, under their own key.
- **Visible falling.** A reader who obtains bytes that do not match a commitment can demonstrate the mismatch. The demonstration concerns those bytes. Showing who served them, or whether an underlying event happened, is a separate evidential task.
- **Availability.** The committed datum remains retrievable. A hash whose content cannot be fetched cannot be verified, so the protocol treats redundant storage of the datum (independent mirrors and archival copies, fetched by a content address the leaf records next to its commitment, then re-hashed and checked against the anchored value) as a property, not a courtesy the operator extends. The chain's commitment binds the datum and its context; it is not itself the storage address, so the leaf carries the mapping from one to the other, and a reader who fetches a copy re-derives the commitment to confirm it is the right bytes. A branch whose data has gone dark is a branch whose hash validity cannot be checked, and it reads that way.

Bitcoin L1 is the candidate used here. Its resistance to changes in history depends on the work securing the accepted chain, the attacker's resources, and continued validation of the protocol's rules. An attacker would compete by producing new work, not by recovering energy already spent. More work does not make an invalid signature valid.[^sketch-pow] Layer 2 protocols and timestamping services can batch commitments under that anchor. Client-side validation can carry selective disclosure. Keeping the committed data available remains a storage obligation outside the chain.

---

## §2 The Fingerprint primitive

The Fingerprint is the signed observation and the proof connecting it to an anchor. The construction has three stages:

1. **Sign.** Encode the datum and its context unambiguously, then compute `d = H(encode(datum, context))` and `sig = Sign(privkey, d)`. The context includes the protocol version, domain, branch identifier, category, and claimed observation time. Units and method belong in the record where relevant. References may point to prior records. They must not include a future collection root that will itself contain this observation: that would make the construction circular.
2. **Collect and anchor.** Put the signed record into the branch's ordered history (§2a), then anchor its root. A direct transaction-body commitment can be checked through the transaction id and its inclusion proof to the block header. An OpenTimestamps proof instead supplies the hash operations connecting the submitted digest to an anchoring transaction and block. These are alternative proof paths; the signature need not be written directly on chain. A witness inscription requires an additional binding: payload to wtxid, witness Merkle root plus witness reserved value to the coinbase commitment, and coinbase inclusion to the header.[^sketch-witness] A txid alone does not commit to witness bytes.
3. **Retrieve and verify.** Obtain the exact datum, context, signature, collection proof, and anchoring proof. Recompute the digest, verify the signature under the stated key, check inclusion under the collection root, and follow the chosen anchoring path to the chain the reader validates. Record the block and accumulated work above it. Missing inputs leave the check incomplete.

Every payload needs a recognized version and domain tag. Verifiers must enforce those tags; they do not prevent a signer from publishing the same claim twice. The encoding must fix field boundaries and byte representation. Trees must specify leaf order, leaf and internal-node hash prefixes, treatment of unequal subtrees, and tree size. These are requirements for a future format, not a claim that the notation here is an interoperable specification.

The reader can check that a particular key signed a commitment and that the committed bytes existed by the block containing its anchor. Later anchors establish an order of recorded commitments. Neither the author's claimed observation time nor the truth of the observation follows from that order. The fee and the work securing the anchor are further quantities, with different owners and different meanings, as §3 sets out.

On-chain payloads carry the commitment required by the chosen anchoring path. Signatures and collection proofs can travel with the off-chain record. The full observation lives wherever the observer chooses to publish it, under whatever privacy constraints are appropriate to that datum. A commitment to a conversation proves that the committed record existed. It cannot establish that the conversation took place as described.

**The hypothetical weather record.** *The Tree of Proof* follows an invented 36.0 m/s reading, a conflicting 3.4 m/s reading from another station, and a later correction to 3.6 m/s. An implementation needs to preserve the distinctions in that story. A logical record might contain:

```
version, domain, branch_id, record_id
claimed_observation_time, averaging_interval, instrument_id
quantity = wind_speed; unit = m/s; value = 36.0
method_reference, raw_data_reference, prior_record_reference
```

This is a field list, not a serialization format. The implementation must choose one canonical byte encoding before hashing or signing; different encodings of the same displayed number need not hash alike. Hash-addressed references bind identified supporting files. The reader still has to retrieve and examine them.

The original signature covers the first record. Its inclusion proof identifies a leaf position and collection size. The anchoring proof connects that collection root to a Bitcoin block. The correction is a separate signed record whose `prior_record_reference` identifies the original digest and whose supporting material explains the scaling error. It appends to the history; it does not replace the old leaf or its proof.

The verifier should produce these distinct results:

| Supplied material | Proof result |
| --- | --- |
| Original 36.0 record and intact proof | `VERIFIED`; the measurement may still be wrong. |
| Changed 3.6 bytes with the original proof | `REJECTED`; the bytes do not match. |
| Original commitment with unavailable record or proof | `INCOMPLETE`; required inputs are missing. |
| Separately signed correction with its later proof | `VERIFIED`; evaluating the correction requires its evidence. |

`ABSENT` is a separate search result: no matching record was found in a stated, completed search. It must not be inferred merely from failed retrieval. No block heights or transaction ids are supplied here because this example has not been anchored.

---

## §2a A branch

A branch is a Merkle tree, anchored as an inscription, chained to its history by a digital signature that binds to the specific extension being inscribed.

The chain begins with a genesis inscription containing the branch's public key and, where the branch is a child of another, the genesis hash of the parent branch it declares itself under. The whole payload is signed by the corresponding private key as proof of possession. The genesis is the only root that does not point backward in its own history. There is no previous root to point to. The parent reference, where present, is a different kind of pointer: outward to another branch, not backward to a prior root of this one.

Every subsequent root is constructed from an ordered, cumulative leaf list. The previous list, including every prior signature leaf, stays intact at its beginning. Initialize `L_0 = [signed_genesis]` and `R_0 = MerkleRoot(L_0)`. The signed genesis cannot contain its own hash or root. Let `L_{n-1}` be the previous list and `new_n` the ordered additions:

1. Form `L_pre_n = L_{n-1} + new_n` and compute `R_pre_n = MerkleRoot(L_pre_n)`.
2. Sign a domain-tagged encoding of the branch identifier, `R_pre_n`, the previous anchored root `R_{n-1}`, the length of `L_pre_n`, and the authorized public key. Call this signature `sig_n`.
3. Append a typed signature record as the final leaf: `L_n = L_pre_n + [signature_record_n]`. It contains the signed fields and `sig_n`. Compute and anchor `R_n = MerkleRoot(L_n)`, recording its tree size. The new signature leaf is added after the previous history; it never replaces the previous signature leaf.

A verifier with the full ordered list checks the final signature record, recomputes the pre-signature root from the preceding leaves, verifies the signature and authorized key, and checks the previous root reference. Inclusion and consistency proofs can support narrower checks without fetching every leaf, but the verifier must identify which checks it completed. A valid signature alone does not prove that the new list retains the old one. The consistency check in §7 addresses that property.

Continuity of the key across roots is a chain of signatures, each link anchored to the substrate and each signature cryptographically bound to the specific extension it authorizes. The signatures do not establish that the same person has held the key throughout.

This buys four things, each scoped to what the construction actually delivers.

Branch ownership is explicit, given the genesis declaration, and follows the private key. Not an administrator's grant, and not resettable by one. The same property makes the key itself the branch's single point of failure, which is what §2c exists to handle: a stolen key is a stolen track record until the theft is on the record too.

Each signature binds to a specific extension. The same signature cannot be replayed into a different root, because a different root would compute a different pre-image root, and the signature only verifies over the original. An external party cannot copy the operator's signature into their own claimed extension; changing an observation leaf changes the pre-signature root. Changing the final signature record must also fail the signature or anchored-root check. The owner can still fork their own branch, by deliberately signing a second, distinct extension of R_{n-1}, but each fork is a freshly committed signature, not a copy of an existing one, and the substrate's clock records which one was inscribed first.

Combined with the consistency proofs in §7, this lets the reader audit key continuity and content continuity against the published anchors. An operator's account of its history becomes checkable wherever the underlying records and proofs remain available.

The parent reference makes a claimed relationship checkable from both ends. The child's own genesis must name the parent's genesis hash, signed under the child's private key and anchored on the substrate. A parent that lists a thousand children whose genesis inscriptions do not point back has a thousand text references and zero attested children. A thousand signed references establish a thousand participating keys. One operator can control them all. Any aggregate weight must start with the children's recorded quantities, account for shared anchors and costs, and state how the reader combines them. Counting keys does not measure independent evidence. The Sybil attack remains possible even when its operator has maintained the keys for years.

The Fingerprint primitive (§2) signs individual observations. The branch construction signs the structural history of the branch itself. In the single-operator case, both layers use the branch key authorized for that part of its history. Rotation links that key to its predecessor (§2c). A signed observation under a branch is therefore traceable in two directions: forward to the leaf, and backward through the branch's signed chain of roots to the genesis the branch was first anchored from.

---

## §2b Branch metadata

A branch that exists structurally (genesis anchored, roots chained, parent attested) is not yet a branch an agent can navigate. The bilateral attestation in §2a tells the agent *this branch's parent is X and its children are Y, Z, …*. It does not tell the agent *which child to descend into for what query*. Without that, an agent reading a category branch with a thousand children has to descend into every one of them to find what it wants. Blind traversal is the failure mode the navigation layer must close.

Two layers of metadata give the agent a route. **Self-description**, published by each branch under its own key, records what that branch claims to cover. **Index leaves**, published by each parent as a catalog of its children, cache those declarations. The agent reads the cache to navigate and can compare it with the signed source. Both layers can mislead; anchoring makes their published versions available for checking.

**Self-description.** Each branch publishes a small set of inscribed leaves under its own key, signed and anchored under one of the branch's roots like any other leaf. A category label declares what the branch is of, a schema declares the structure leaves are expected to carry, and optional cross-references name peer branches the operator considers related, competitive, or complementary. Shared labels would have to emerge through use and agreement. A reader can compare a branch's label with its leaves, although deciding whether the content belongs under that label may require subject knowledge. A reciprocated cross-reference establishes a mutual declaration, with whatever weight the reader gives it.

**Index leaves.** A parent branch publishes a structured catalog of its children, refreshed at each of the parent's anchors. For each child, the index records: the child's genesis hash (the bilateral attestation pointer), the child's declared category label copied from the child's self-description, the child's four-force vector at the moment the index was last refreshed, and a pointer to the child's self-description leaf so the agent can verify if it descends. An agent landing at a parent reads the index and matches its query against the children's labels and weight summaries. It can then visit selected branches instead of walking every child. How much work this saves depends on the organization of the tree, the quality of the labels, and the query. The construction alone supplies no logarithmic bound on navigation.

**Cache versus authority.** The parent's index can be checked against the child's signed self-description. If the index says *category: oncology* and the child declares *category: cardiology*, a reader with both records can demonstrate the discrepancy. Agreement between them still does not establish that either label fits the work. Omission is harder to detect: finding a child the parent left out requires discovery outside that parent's index. An agent in a hurry may trust the cache. An agent conducting an audit pays for the additional retrieval and comparison.

**The four forces apply at both layers.** A reader can examine an index's refresh history, its costs, its position in the tree, and the consistency of its bytes. That history can inform a decision to rely on it. Establishing that its previous descriptions were accurate requires comparison with what they described. Old metadata can remain misleading, and a new branch can be right.

With self-descriptions anchored under each branch's own key and index leaves cataloging children at each parent, the directory carries a history an agent can inspect. This answers part of *The Index Problem*: a rendered view can be compared with records its publisher cannot simply replace. Discovery, omission, and the cost of checking remain. A dominant index can still shape what a reader encounters.

---

## §2c Key lifecycle

The construction so far treats the branch key as immortal. Keys are not. Whoever holds the private key can extend the branch, and the substrate cannot tell the thief from the owner. Four mechanics record changes in authority, each an ordinary leaf, inscribed and anchored like any other. They make declared transitions checkable; an undisclosed theft or sale can remain invisible.

**Rotation.** The operator inscribes a hand-off leaf under the old key: the new public key and the height at which authority transfers, signed by the old key. From that height forward, roots signed by the new key extend the branch; roots signed by the old key read as forks. The track record survives the hand-off because the hand-off is itself on the record, a signed link between the two keys' histories.

**Revocation.** A detected compromise is announced the same way: a revocation leaf, signed by the old key or by a pre-committed recovery key, declaring the height after which the old key's signatures are unauthorized. Earlier signatures remain part of the record. Later ones read as contested. The revocation's publication is dated by its own anchor; it cannot establish when the key was first compromised.

**Succession.** Institutions outlive their operators. A succession leaf pre-commits the key, or the quorum, that inherits the branch if the current key goes silent for a declared interval. Applying that rule requires a defined publication window and a way to determine which records count as activity. A reader cannot infer global silence from an unreachable server. Reliable activation and dispute handling remain design work; publishing the succession rule does not solve them.

**Multisig governance.** A branch whose roots require m-of-n signatures converts single-key theft into a quorum problem. The genesis declares the quorum; changes to the quorum are themselves hand-off leaves, signed under the old quorum.

What a reader does with a contested window, two keys claiming the same branch between compromise and revocation, is interpretation. The reader can verify the hand-offs, revocations, and forks that were anchored, in their recorded order, under the keys that signed them. Publication does not establish when a theft began, and an earlier signature can remain valid while later evidence changes whose testimony the reader believes it carries.

---

## §3 The four forces

The sketch records four dimensions for each node. They describe its commitment history; they are not independent tests of its accuracy. Age and accumulated work, for example, can grow together.

- **Time**. `t = now - block_time(h)`. This is an estimate of the anchor's age using the block timestamp. The block gives a position in the accepted chain, not a certified time for the event described. Age accumulates without a new payment. A buyer of the key can acquire control of a branch with an old history (§8a).
- **Value**. Two signals, reported separately: `fee = fee_paid(h)` and `work = chainwork(tip) − chainwork(h)`. Here `fee_paid(h)` means the fee of the transaction carrying the anchor, identified by its transaction id; height alone does not identify a payment. The fee belongs to that transaction or batch. It does not establish what any individual observer personally sacrificed. A sponsor can pay it, and many observations can share it. The work measure is the network's accumulated proof of work above the anchor. It describes confirmation depth in work, not energy personally burned by the signer or a precise number of joules. Neither quantity establishes the importance of a claim.
- **Proximity**. `p = distance_from_trunk(node)`. This measures position within the declared branch structure. Choosing categories and deciding how position should affect weight require judgment. A place near the trunk is not a credential of accuracy.
- **Hash validity**. `hv = (H(encode(datum, context)) == committed_hash)`. This checks whether the supplied bytes and context match the commitment. A false observation can remain hash-valid indefinitely. Unavailable data leave the check incomplete; they do not produce a demonstrated mismatch.

A node's weight is not a single scalar the chain computes. Any weighting function, `w = f(t, fee, work, p, hv)`, is the reader's to choose, publish, defend, or revise. The inputs come from different checks: a validated chain, transaction data, the declared tree, and the retrieved datum. Combining them does not remove their limits. Whether a decade of age should outweigh a heavy fee paid yesterday is an open question this sketch does not settle. Two readers can verify the same inputs and assign different weights. Each still has to test the observation against the world.

---

## §4 Collections and the hierarchy of weight

Many signed observations can share the cost of an anchor. A Merkle tree provides the inclusion proofs.

An oracle adds a window’s signed observations to its history and constructs the signed extension described in §2a. One transaction can anchor the resulting root. Each included observation then has a Merkle inclusion proof; it needs no separate on-chain transaction.

An operator chooses which observations to collect, how often to anchor them, and how to place them in the branch structure. A reader sees those choices and their costs. Frequent anchoring may reflect urgency, budget, habit, or the price of block space. An important collection can be cheap to anchor, and an expensive one can be trivial. Its fee is shared across its leaves; counting that full fee as a separate sacrifice for every leaf would multiply expenditure that occurred once.

One scaling path is to anchor Merkle roots on L1, distribute the leaves through a relay mesh, and choose a cadence the operator can sustain. A Nostr-shaped network could carry the leaves. OpenTimestamps provides an existing batching reference and free calendar services; a user can obtain a timestamp without personally paying an on-chain fee.[^sketch-ots] That is useful for access and a limit on what a timestamp says about personal commitment.

A deployment also needs a fee policy. When fees rise at a scheduled anchoring time, the operator can pay more or delay publication. The resulting fee and cadence reflect that choice as well as the material being anchored. A reader cannot infer the importance of a collection from either quantity alone.

---

## §5 Legible silence

The active-attendee requirement adds evidence of activity to a missing observation. It cannot establish why that observation is missing.

An oracle's node publishes heartbeats: low-stakes signatures on routine collections, channel updates if the substrate is Lightning-shaped, or pings on public relays. Each shows that the key signed that message. Their receipt dates alone do not establish when they were signed. Evidence of fresh key use needs a message bound to an unpredictable challenge revealed within the window, with a verifiable publication deadline. Otherwise an operator could prepare heartbeats in advance. Specifying and testing that freshness rule remains implementation work; even fresh messages do not prove uninterrupted availability between them.

For a specified observation and window, a verifier can distinguish three states within the records it has inspected:

- `SIGNED`. The oracle committed.
- `ACTIVE_NO_COMMITMENT`. The oracle was demonstrably active; no commitment appeared.
- `ABSENT`. No activity from the oracle was established in that window; its reason for absence is unknown.

A heartbeat does not prove that the oracle received the particular observation, understood it, or could publish a response. Disagreement, lack of information, a local failure, coercion, and filtering before confirmation can all leave activity without a commitment. Redundant broadcast paths and retry across blocks may improve delivery; the state alone cannot separate an anchor held back from one filtered out. Patterns over time can inform an inquiry but do not settle its cause.

Attendance is voluntary. An operator can stop publishing heartbeats, leaving no further evidence from which to distinguish a deliberate exit from failure. A reader can identify the last observed pulse and the subsequent gap in the records it examined. It cannot turn that gap into a dated confession. These states preserve evidence for interpretation; conventional logs can also record activity and missing responses. The proposed difference is that the published observations are anchored outside the operator's editable log.

---

## §6 The layers at a glance

| Layer | Record | What a reader checks |
| --- | --- | --- |
| Bitcoin anchor | Commitment connected to a block | The complete proof path and accepted chain history. |
| Category index | Signed references to branches | The declarations behind the index and evidence of omissions. |
| Branch history | Cumulative ordered leaves and signed extensions | Authorized signatures, inclusion, and consistency between roots. |
| Observation | Datum, context, signature, and supporting references | Exact bytes and proofs, then separate evidence about accuracy. |

Multiple public keys need not represent independent sources. Position and accumulated history are inputs to a reader's judgment; they do not supply a ranking of truth.

---

## §7 Branches in time: the chain within the chain

A single anchor is a snapshot. A branch's history is a different object, and reading it correctly matters.

Write an anchor in shorthand as `(root, block)`. The actual verification record also needs the branch identifier, tree size, transaction data, and the complete proof path from the root to that block. The root is a Merkle hash of the branch's state at the moment the root was computed. The block is the Bitcoin height at which the root was inscribed. The anchor commits to the leaves whose inclusion proofs terminate at that root. A leaf added to the branch later falls outside that snapshot; its absence from the earlier root does not make the leaf invalid.

A long-running branch is therefore a sequence, not a single object:

```
anchor_1 = (root_1, block_N1)
anchor_2 = (root_2, block_N2)
anchor_3 = (root_3, block_N3)
...
```

Each anchor commits a branch state that existed by its block. A reader asking what the branch had recorded by a chosen block verifies against the nearest anchor at or before it. A calendar date requires care about the limits of block timestamps. *What is new growth since anchor_k* is the suffix added after the earlier tree size, once consistency with that earlier ordered list has been checked. Identifying those additions requires the relevant tree data; a set comparison would lose order and repeated entries.

The **consistency proof** makes the append-only claim mechanically checkable: a proof that the earlier ordered leaf list is an unchanged prefix of the later list, checked using both roots and tree sizes.[^sketch-ct] It shows that the new tree retains the old leaves unchanged and adds only new leaves. An operator can publish an incompatible root, but cannot produce a valid consistency proof for that claimed extension. A reader who checks rejects it. Certificate Transparency supplies the reference pattern. Applying it here requires the canonical tree conventions already specified in §2.

For a leaf on a long-running branch there are three states, each read relative to the chosen anchors and the tree data available to the reader:

- `ANCHORED`. Provable under at least one inscribed root.
- `PENDING`. Present in the branch's local tree, not yet under an inscribed root.
- `ABSENT`. Not found in the anchored or pending records inspected.

The last state requires a stated search scope. A missing proof alone does not establish absence from every root. If required data cannot be retrieved, the check is incomplete and should be reported that way.

"New growth" is not a fourth state. It is a reader's frame: a leaf anchored under a later anchor but not an earlier one. Change the anchor the question is posed from and the same leaf shifts. The architecture does not need a flag for "new." It needs anchors and consistency proofs, and *new* becomes a query rather than a stored property.

**The summary leaf.** Reading a branch's full tempo by walking every anchor and every root is possible but expensive. The branch can publish a **summary object**, a structured leaf listing the tuple `(root, block, value_spent, leaf_count)` for each past anchor. The summary is itself inscribed under the branch's key, under a root, at a block. It is a leaf whose content is the branch's own index of itself. `value_spent` refers to the anchoring transaction's fee as scoped in §3. A shared batch must not be counted repeatedly as independent expenditure by every leaf or branch it contains.

The property this buys is **trust-optional reading**. A reader who trusts the summary obtains the tempo in one retrieval. A reader who checks it locates each anchor, verifies the root and transaction fee, and examines the tree data needed to establish the leaf count. Bitcoin alone does not supply all those off-chain contents. A reported tuple can be checked against its sources; detecting omitted anchors requires a wider search. The summary saves work by offering a claim about the history, and the underlying records let a reader audit that claim at a cost.

Over time the branch publishes a sequence of summary leaves: `summary_1`, `summary_2`, `summary_3`, each inscribed at its own block, each listing the prior entries plus new entries. The branch history containing these leaves carries its own consistency proofs. Checking that a summary retained all the prior summary entries is a separate comparison of their contents. A branch thereby carries a chain of its own, nested inside the Bitcoin chain that guards it. Three rules keep that self-index auditable.

First, keep the summary strictly structural. Each tuple is `(root, block, value_spent, leaf_count)` and nothing else. The moment the summary begins carrying the body's self-description, *who we are, why our inscriptions matter*, the measurement layer has become a marketing layer, and the protocol's cleanness erodes. Self-description belongs inside ordinary leaves, where a reader can weigh it in context. Where the line sits in marginal cases, whether a human-readable collection label is structure or marketing, is a judgment the spec cannot make for the operator.

Second, the right to summarize a branch is not the branch's alone. Any third-party observer with the required anchors, tree data, and proofs can compute and publish a summary of its tempo, signed under their own key. External summaries can cross-check internal ones. Their independence depends on what the observer actually retrieved and checked, not merely on using a different key.

Third, child counts follow the attestation rule in §2a. A reader can check the summarized count against those signed references. Finding omitted children still requires looking beyond the parent's list; the count does not establish independent organizations or sources.

---

## §8 Incentives above the substrate

Bitcoin pays miners through block rewards and transaction fees. Continuing that income can be more valuable to them than attacking the network; the security argument also depends on competing work and the rules enforced by validating nodes. Previously spent energy is a sunk cost. It does not, by itself, compel honest behavior.

The proposed extension to branches is an incentive hypothesis. An operator that depends on readers trusting its history may have something to lose by contradicting that history. Consistency proofs let a checking reader reject a purported extension that drops old leaves. Preserved summaries let an auditor expose a false account of earlier anchors. Those are consequences of verification. What happens to the operator's business or reputation depends on who notices and what they do next.

The incentive holds when the expected benefit of continued credibility exceeds the expected gain from betrayal. Neither quantity is supplied by the chain. A long history may make an operator reluctant to cheat; it may also make one decisive lie more valuable. A century-old branch does not lose a century of recorded time when its owner lies. Readers may discount that history once evidence of the lie reaches them. Some may never see it.

An unchanged false claim can retain a valid hash, and an operator can keep paying for anchors while breaking the promise recorded in them. Cryptographic consistency supplies no automatic penalty for either. A conclusion about conduct requires evidence from outside the commitment, accessible records, and readers willing to judge it. No weighting rule establishes in advance that deception will be irrational, even in ordinary operation.

The construction makes particular records and revisions checkable without appointing a custodian to certify them. Whether this produces better accountability than a simpler signed archive is a question for the build. §8a describes attacks that such a test must include.

---

## §8a Threat model

The seams are the philosophical exposures. These are the engineering ones. Each entry names the attack, what it costs to run, and what the reader sees.

**Sybil children.** An operator manufactures sock-puppet children to inflate a category branch's cardinality. Each child needs its own signed genesis and anchor history, but costs can be shared through batching. Many shallow, synchronized histories may prompt scrutiny. An operator can also age the keys, vary their schedules, or buy established branches. Time does not establish that the participants are independent (Seam I).

**Collusion.** Oracles that look independent coordinate their observations. The substrate cannot distinguish agreement from conspiracy. It preserves material for an inquiry: first observed anchors under a key, anchor cadences, funding paths where they touch the chain, and declared structural proximity. A first anchor is not the key's creation date. Shared schedules can have innocent causes, and coordination can leave no obvious pattern. Assessing independence requires evidence about the writers and their methods.

**Source dependence.** Ten oracles republishing one upstream feed are one oracle wearing ten signatures. The four forces cannot see the upstream. The protocol's answer is a disclosure convention, self-description declaring method and source, and the convention is checkable only socially. A reader auditing convergence has to ask what each oracle independently measured, and the honest answer is sometimes: nothing.

**Targeted data withholding.** Seam VIII run deliberately: the operator serves the datum to allies and withholds it from auditors. Mitigation: third-party content-addressed mirrors, which the availability property invites. An operator whose data has only ever been served from their own endpoint is advertising the exposure.

**Key compromise.** §2c is the machinery; the window between theft and revocation is the residual risk, and multisig narrows it. Leaves inside a later-revoked window read as contested, which is what they are.

**Commitment farming.** An adversary can withhold committed contents, anchor both sides of a question, wait, and reveal only the winner. Predictable contents need additional hiding protection if the adversary wants to prevent guessing (§1). In January the farmer commits to both "the drug trial succeeds" and "the drug trial fails," with costs that can be shared through batching. In June the trial reports, the losing hash stays opaque, and the winning one is revealed with five months of anchor age behind it. Run this across fifty questions and the selection appears prescient while every disclosed proof remains valid. A reader can discount a record assembled through selective revelation, but only to the extent the wider set of commitments is discoverable. Hiding the losing side under unrelated keys makes that inquiry harder. A branch that wants its predictions evaluated should publish its misses as well as its successes.

**Reputation cash-in.** An operator can sell the key quietly, and the buyer acquires control of the branch's accumulated history. §2c makes a declared transfer visible; it cannot reveal every undeclared sale. Or the operator uses the history directly to support one decisive lie in a dispute worth more than continued credibility. This is a failure condition of §8's incentive hypothesis, not an exception the protocol can price and exclude. A reader needs evidence of the interests at stake, and may not obtain it in time.

These attacks can mislead a reader while leaving the underlying cryptographic checks intact. Testing must therefore cover interpretation, discovery, and source independence as well as proof validity.

---

## §9 The eight seams

*Bodies That Believe* names seven seams in the argument. This appendix treats data availability separately as an eighth engineering exposure; the narrative includes it in the difficulty of discovering and documenting a broken promise. The short version:

- **I. Wealth bias survives hard money.** Weighting by expenditure favors the party with more to spend. Long histories can be purchased or accumulated by correlated actors. A recorded fee is neither an equal sacrifice nor a vote from an independent source.
- **II. The trunk is abstract.** A broad commitment such as "protect children" leaves the dispute about its meaning unresolved. Shared words can carry conflicting practices. This values metaphor is separate from calling Bitcoin the anchoring trunk; neither interpretation is chosen for the reader by a hash.
- **III. Who pays for security?** Meeting basic needs through automation would not remove every scarcity or establish the end of money. The funding question remains within a monetary economy: as the block subsidy declines, what demand sustains transaction-fee revenue, and what security does it support? The usefulness of an archive does not guarantee that its users will fund enough mining. Batching can expand access while reducing anchoring expenditure per observation.
- **IV. The compass only works on agents that consult it.** An agent must retrieve the records, interpret them, and have reason to act on what it finds. Access to a reference does not ensure that the agent's objectives respect it.
- **V. Weight is not meaning.** A heavily anchored observation can be false. A person can offer trustworthy evidence without an anchor. The four dimensions organize a commitment's history; they do not supply the test of its truth or the meaning of a promise.
- **VI. The timescale of rot.** A broken promise can remain undiscovered while its branch keeps growing. Later accountability depends on the evidence being found, preserved, and read. Anchoring can preserve an earlier commitment for comparison; it cannot undo the harm or guarantee a faster recovery.
- **VII. The mirror has a gate.** Reliable access to the tools used for this book depends on money and connectivity that its intended readers do not all have. Access to the proposed records also requires software, data, and time to check them. A permissionless substrate does not distribute those resources equally.
- **VIII. The data can go dark.** The chain holds the anchor, not the datum. The availability property in §1 reduces the exposure; targeted withholding (an operator serving the datum to some readers and not others) remains an attack the substrate cannot see.

A test plan needs to address all eight exposures.

---

## §10 What to build first

The minimum viable fingerprinted oracle is smaller than the architecture. An engineer asking *where do I start* should start here:

1. **One oracle. One key. One category.** A weather station. A bond-yield scraper. A local election tally. Any source the engineer already trusts, willing to publish under a public key whose rotations, if any, will be on the record (§2c).
2. **Daily inscription.** One Merkle root per day, anchored via OpenTimestamps. A year of publication would let the builder examine continuity, recurring costs, and gaps.
3. **A public verifier.** A static page that takes the public key, a date, and an observation, and returns `VERIFIED` / `REJECTED` / `INCOMPLETE` for the proof check, or `ABSENT` for a completed search with no matching record in its stated scope. It identifies the anchor, the records searched, and any missing inputs. `VERIFIED` means that the supplied record passes the signature, commitment, and anchoring checks. It is not a judgment that the observation is true. A mismatch concerns the supplied proof or bytes; absence concerns the stated search scope. No account is needed to run the check.
4. **A second oracle, unrelated.** The same category and anchor schedule, with a different source and key. Establish what each source independently measures before treating their agreement as corroboration. Shared upstream data can produce matching records without a second observation.
5. **A counter-commitment from a third party.** Publish and verify a dissenting record using the same format as the original. This demonstrates entry and verification; it does not adjudicate the dispute.

That is the seed. A year of two oracles and a verifier would let a builder examine recurring costs, data retrieval, corrections, and gaps in publication. The test should include a false but unchanged observation, changed bytes, missing data, and witnesses drawing from the same upstream source. Compare what a reader learns with what the same records would show in a simpler signed archive. This could test parts of the proposal. It would not establish that institutions will adopt it or that machines consulting it will behave well.

---

## What Already Exists

Bitcoin has been running since January 2009. Public-key signatures, Merkle trees, hash chains, timestamping, inscriptions, and consistency proofs also exist. A builder can use those primitives to test this proposal without launching a token or a new chain.

The composition remains work. Payload formats need implementation and review. Verifiers need to agree on what they check. Operators need to keep data available, and readers need ways to discover it. The choices about labels, weights, and interpretation cannot be delegated to the existence of the primitives.

The full datum behind an anchor lives in a separate storage system: a mirror, an archive, or another place a reader can retrieve and check it. A USB stick in a drawer may preserve a private proof. A public branch needs copies accessible to its readers. Someone must provide that storage and maintain the software, even when the timestamp service is free. The anchor does not discharge those obligations.

The first useful result would be modest: a reader verifies an earlier commitment, finds the evidence needed to evaluate it, and can show the next reader how the conclusion was reached. That is something a builder can start testing now.

[^sketch-pow]: Satoshi Nakamoto, *Bitcoin: A Peer-to-Peer Electronic Cash System* (2008), §§4 and 11, <https://bitcoin.org/bitcoin.pdf>. The security argument concerns competing valid chains and accumulated proof of work. It does not require reversing entropy.

[^sketch-ots]: OpenTimestamps, "How it Works," <https://opentimestamps.org/>. A timestamp proves that data existed before a point in time. Calendar services can batch requests and are available without a user paying a separate on-chain transaction fee. This establishes a commitment's timing, not the truth of its contents or personal sacrifice by its author.

[^sketch-witness]: Bitcoin Improvement Proposal 141, [Commitment structure](https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki#commitment-structure). The witness commitment binds the witness root and reserved value through a coinbase output.

[^sketch-ct]: RFC 9162, [§2.1.4, Merkle Consistency Proofs](https://www.rfc-editor.org/rfc/rfc9162.html#section-2.1.4). This is a reference for the ordered-prefix property and proof verification, not a specification or security review of the proposed branch composition.
