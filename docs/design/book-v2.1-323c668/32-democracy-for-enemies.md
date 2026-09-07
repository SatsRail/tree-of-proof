# Democracy for Enemies

> Plurality is the condition of human action because we are all the same, that is, human, in such a way that nobody is ever the same as anyone else who ever lived, lives, or will live.

Hannah Arendt, *The Human Condition*, 1958

---

Protect children. Keep your word. Help the vulnerable. Familiar commitments, and possible starting points for people who disagree about much else. The words alone do not establish how widely the commitments are shared, what exceptions their speakers permit, or what any speaker does when keeping the promise becomes expensive. A common phrase can conceal the disagreement that matters most.

So the trunk is not something history hands over settled, and it is not mine to declare. Bitcoin supplies the shared history described in the previous chapter. A trunk of shared values would be a separate interpretation, made by readers and communities, of what actors from incompatible worldviews chose to anchor. The tree could preserve those choices and the challenges made against them. A reader would still have to ask whether the writers were independent, whether they meant the same thing, and whose commitments never reached the record.

The main branches, if they grow, might gather around such commitments as sanctity of life, protection of the vulnerable, truth and accountability, sovereignty of the person, reciprocity, and stewardship. These are candidates, not a constitution the tree has already ratified.

Sub-branches would carry more specific positions: property rights, governance structures, the boundary between the individual and the collective. Agreement at the level of a principle need not survive contact with its implementation. The useful record would show both, without presenting agreement on the wording as a resolution of the dispute.

## The Problem the Tree Addresses

Michael Ignatieff argued in *The Politics of Enemies*[^ch32-1] that democratic opponents must remain adversaries rather than become enemies: people whose right to compete and win is recognized even in defeat. When that recognition collapses, the rules of competition become another weapon in the fight. Rebuilding shared legitimacy is necessary work. The question here is smaller: what record could the parties still use while that legitimacy is missing?

Armstrong, Bostrom, and Shulman's *Racing to the Precipice* models a related problem in AI development: competition to finish first can reward reduced safety precautions.[^ch32-3] It does not model every political conflict. It helps name the difficulty of relying on unilateral restraint when a participant expects rivals to exploit it. A common record would not remove that incentive, but it could make some promises and departures from them harder to revise after the outcome is known.

The tree would not ask for political conversion before accepting a commitment. A hostile signer's record would face the same verification checks as a friendly one. Those are the checks described in *The Tree of Proof*; agreement on their result need not imply agreement about the claim's meaning.

The proposal does not require every observation to be written separately to the base layer. Companies, institutions, and coalitions could maintain their own Merkle trees and anchor batches of records. An initial anchor would bind a branch's public key to a stated commitment. Later anchors would commit to the records it publishes over time. This requires deliberate record-keeping, publication, and preservation; ordinary economic activity does not produce the proposed history by itself. How the trees are built and where their contents are stored belongs to *The Implementation Sketch*.

## Where the Incentives Align

Operating a branch, disclosing useful records, and checking other people's claims all cost something. These two hypothetical cases ask who might find those costs worth paying. Neither describes a deployment.

An AI company could publish the commitments and reference material used to assess a system before deploying it, then preserve revisions and incident reports alongside them. If an incident occurred, an investigator could compare the earlier record with the company's later account. Contributions from people outside the company could supply evidence the company would not choose to preserve itself. That would be useful only if the material were relevant, available, and examined by someone capable of challenging it. Anchoring a standard does not make the standard adequate or establish that the company followed it. Whether this practice would reduce an insurer's uncertainty enough to affect coverage is an untested commercial question. It supplies no automatic defense against responsibility for harm.

The second case is a hypothetical aid organization. It anchors a commitment to provide care regardless of race, religion, or political affiliation, then publishes selected records of its work. The promise is clear enough to challenge, but an inscription cannot tell us whether it is being kept.

Suppose it pays suppliers, partner organizations, and field staff through Lightning. The institution publishes settlement evidence tied to invoices and signed attestations from counterparties, then anchors batches of those records. An observer cannot read aggregate payment activity from the public chain. The observer can check the disclosed evidence against its anchors and verify the signatures, within the limits of the payment proof described in the appendix. A signature identifies a key. Establishing that the key belongs to a particular supplier, that the supplier is independent, and that a payment relates to work in a particular place requires evidence outside the chain.[^ch32-2]

Three years later there could be a substantial history to examine. It might support an account of operational presence where those external links had been checked. It would still not establish impartiality or effective care. The organization could keep paying suppliers while refusing treatment to one group of people. Every payment could be real, every signature valid, and the founding commitment broken.

The value of the record would appear when someone brought evidence of that refusal. The earlier promise and the published payment history could be compared with testimony, patient records, or an investigation, subject to the privacy obligations that such evidence carries. The chain could help preserve what was asserted before the dispute. The inquiry would establish what happened.

Missing records would require the same restraint. A quarter with no located anchor might mean interrupted publication, unavailable data, a change in operations, or an incomplete search. A key signing other records in that quarter would establish that it signed those records. It would not tell us why a particular report was absent. A gap can give an investigator a question to pursue; it cannot supply the answer.

A donor might prefer an organization whose claims come with records that can be independently checked. Another might find a conventional audit more useful, or decide that disclosure and verification divert resources from care. Adoption would depend on demonstrating enough benefit to justify those costs. A history of anchors alone is no reason to reward an organization or penalize a peer that does not publish them.

## The Inverted Commons

The tragedy of the commons describes a risk: individual incentives can deplete a shared resource when no effective arrangement limits their use. Each herder gains from adding one more sheep while sharing the cost of a damaged pasture. The incentive to take is immediate and personal. The cost of degradation is distributed and delayed.

Could private reasons to maintain a record also sustain a useful public reference? An operator preserving its own history might contribute material other people can consult. Councils, contracts, audits, and sanctions would still be needed to govern behavior; the tree would preserve some of the evidence used in that work.

An organization might preserve records because customers, partners, or donors use them. Other readers could benefit without paying the organization, and might never contribute records themselves. That free use could be valuable, but someone would still have to fund storage, discovery, and verification. Running a Lightning node would not, by itself, supply those services or produce trustworthy observations.

The incentive also has a limit. A long history can make a promise costly to betray, but it can make a lie more persuasive. An operator may publish a false claim without changing a single old byte, or sell a trusted key to someone who intends to exploit it. If the gain exceeds the expected loss of reputation, accumulated history is an asset to spend. The appendix treats that case as part of the threat model, not an exception the architecture can wish away.

If an operator stops publishing, the anchors already confirmed do not disappear with it. Readers who retained the underlying records can still verify them. A cessation of publication may be detectable within a defined search and reporting window, but it does not prove that operations stopped, that a promise was broken, or that all evidence of an exit has been found. What persists is the earlier commitment, provided someone can still produce the data it committed to.

A partial network could be useful if enough relevant writers and readers found it worth maintaining. That is a more modest requirement than becoming the default reference for everyone. The initial question is whether it helps anyone reach a better-supported conclusion than the same evidence in a simpler signed archive. Until that comparison is made, adoption and better accountability remain possibilities to test.

## Why the Tree Has to Admit Enemies

Shared incentives can make correction difficult even when no one needs to coordinate a lie. If every reader benefits from the same conclusion, an inconvenient observation may receive little attention. A record filled by allies could preserve that neglect as faithfully as it preserves anything else.

Someone who does not share the benefit may have a reason to investigate. The outsider need not be an enemy, but a system meant to preserve unwelcome evidence should allow an enemy to contribute it. Hostility can motivate scrutiny. It can also motivate fabrication. The record must leave room to challenge both.

Independent observations can test a shared assumption. Ten adversarial-looking accounts repeating the same source cannot do the work of ten independent witnesses.

Imagine a Brazilian merchant, a Chinese miner, a European node operator, and an American aid organization writing from different positions. Their geographical spread would not establish independence. They might share an owner, a data feed, a funder, or a mistaken report. Separate keys prove separate signatures, not separate minds or sources. A reader would need evidence about those relationships before counting agreement as corroboration.

Nor does open entry ensure that inconvenient evidence will be heard. Wealth can buy publication, distribution, and the histories of established keys. The proposal could make a dissenting commitment harder to erase once it has been preserved by readers. Whether dissent then receives a fair hearing depends on the people and software doing the reading. That is where the hope of correction has to be tested.

## Democracy for Enemies

Bitcoin lets enemies verify transfers without entrusting the ledger to either party. The tree asks whether a related arrangement could help them compare commitments. Agreement on a transfer is a narrower task than agreement about a value.

Suppose two nations that despise each other both anchor a commitment to "protect children." Each publishes records under its own keys. Neither needs the other to host the only copy of its promise. They can disagree about its meaning and still verify that particular statements were signed and anchored before the dispute arose.

An AI comparing those records would need more than the two phrases and their age. One reader might emphasize a long publishing history. Another might discount it because both branches relied on the same official statistics. Both could verify the same anchors and reasonably reach different judgments. The record would expose some of the grounds for disagreement; it would not decide which reader was right.

Ignatieff's political problem remains. The tree would not make enemies accept one another's legitimacy. It would offer them a place to preserve claims without giving either side sole control of the other's history. A hostile signature can pass the same verification as a friendly one. The moral and evidentiary weight of the signed claim still has to be argued.

There is no ballot in that arrangement, and no equal vote implied by a payment. Expensive commitments might reveal what well-resourced participants choose to support. They would not, without further evidence, reveal what humanity believes or what everyone ought to value.

I use democracy here as a metaphor for participation across incompatible positions, not as a claim of political representation. The right to publish without another participant's permission is valuable. It does not settle who can afford to publish, who can be found, or which commitments deserve authority. Those questions continue into the next chapter.

If enemies choose to record what they care about, the structure could preserve their agreements and their disputes without asking either side to forgive the other. They would still need a reason to consult evidence and accept challenges; an inscription fee cannot supply it. Whether that record helps them live together depends on what they do with it.

[^ch32-1]: Michael Ignatieff, "The Politics of Enemies," *Journal of Democracy*. https://www.journalofdemocracy.org/articles/the-politics-of-enemies/

[^ch32-2]: Public anchors establish commitments to disclosed data; they do not reveal a node's total throughput. A preimage must be interpreted with the invoice and settlement evidence it is claimed to support, and counterparties can attest falsely or collude. An operator can generate self-payments or use several keys it controls. A directory helps find a counterparty's records but does not establish its independence or location. A long history may supply reasons to examine an attestation more closely; it cannot make the attestation true. The proposed verification and threat model are described in *The Implementation Sketch*.

[^ch32-3]: Stuart Armstrong, Nick Bostrom, and Carl Shulman, *Racing to the Precipice: A Model of Artificial Intelligence Development*, FHI Technical Report, October 2013; subsequently published in *AI & Society*. The model examines incentives in an AI development race. Its application to the broader political problem here is an analogy. https://nickbostrom.com/papers/racing-to-the-precipice.pdf
