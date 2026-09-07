\chapter*{Part VI --- Blueprint for a Unified Context}
\addcontentsline{toc}{part}{Part VI --- Blueprint for a Unified Context}
\thispagestyle{plain}

\bigskip

*What follows is a proposed architecture: commitments arranged in a tree, signatures connecting them to keys, indexes through which readers find them, and the seams where the design still needs testing.*

---

# The Externality

Software agents can read documents, call tools, and pass results to other software. A workflow can contain many such agents without containing many independent sources of evidence. If several agents consult the same mistaken account, their agreement can repeat the mistake.

The number of deployed instances does not settle that question. Different models, training methods, tools, and human checks can introduce meaningful differences. Copies of one model can also work from genuinely different observations. What matters is which evidence supports an answer and whether the supposed checks depend on the same source.

The problem becomes harder when generated material enters the information on which later systems are trained or evaluated. A claim can return through several intermediaries looking like corroboration. Preserving where it came from is one way to make that dependence easier to see.

## What a Closed Loop Does

A loop becomes vulnerable when its apparent corrections keep returning to the process being checked. That can happen when outputs are used as training data, when evaluators share a source of error, or when the only surviving account of a failure is controlled by the organization responsible for it. These are different mechanisms. They require different tests.

Outside information can still enter a laboratory's pipeline. Human raters, measurements, new documents, and independent evaluations are real sources of correction, even when a lab selects them. Selection can introduce bias without making every selected observation worthless. The question is whether an apparent correction brings evidence that can contradict the process's earlier answer.

Population genetics offers an analogy, with limits. In 1964 H. J. Muller described how a finite population reproducing without recombination could lose its least mutation-loaded class through chance. Under conditions where it cannot readily be restored, harmful mutations can accumulate. This is the mechanism called Muller's ratchet. It does not mean that a copying system is incapable of every kind of correction, or that a lineage needs awareness of its errors.[^ch27-muller]

Machine-learning research identifies a different mechanism. In experiments reported in *Nature* in 2024, Ilia Shumailov and colleagues found that recursively using generated material in training could degrade later models' representation of the original distribution, including rare events. The result concerns the training regimes examined. It is not an inventory showing that every production model is already collapsing.[^ch27-collapse]

The way data are retained matters. In experiments reported by Matthias Gerstgrasser and colleagues, accumulating earlier real data alongside successive synthetic generations avoided collapse in the regimes they tested. That is evidence against treating degradation as an unconditional law of synthetic data. It is not a guarantee for every model or mixture.[^ch27-accumulation]

Muller's ratchet and model collapse both make repeated copying worth examining. Their mechanisms are not interchangeable. A signed archive would not introduce genetic recombination or repair a training distribution by itself. Its proposed contribution is narrower: help a later reader trace an account back through the copies and recover what an earlier source actually committed to.

## What Engineers Found, From the Other Side

Software verification makes another useful distinction. Checking a release against a trusted signature can establish that the file matches what a particular key signed. The check depends on protecting the verifier and its trust reference from the change it is meant to detect. It does not establish that the signed program is benign. A legitimate publisher can sign a defective release.

Reproducible builds allow the same source, build instructions, and specified environment to produce bit-for-bit identical artifacts. Independent parties can use that property to compare a distributed binary with a reconstruction. Agreement makes some substitutions easier to detect. It does not prove that the source code itself is correct or safe.[^ch27-builds]

These checks illustrate a boundary of authority. The producer can publish a new release. A reader with the earlier file, signature, and an adequate verifier can still examine the earlier release. The evidence is less useful if the producer also controls the only surviving copy and every means of checking it.

## Who Controls the Reference

External evidence and independent custody are different requirements. A lab can learn from a measurement it commissioned. A rival can repeat the same error. In either case, readers also need to know whether the publisher can withdraw the evidence on which the assessment depends.

Public institutions can require retention, fund independent measurements, or maintain a reference dataset across many model releases. Those functions need not wait for a new rule after every update. A curator can make the material usable through an index. The control problem arises when that curator also determines whether anyone can retrieve what the index excludes.

The concern is exclusive control of the reference. Readers need ways to inspect evidence even if its original publisher changes position. This is what the title calls an *externality*. It differs from the economic use of the word for costs or benefits imposed on others. A record outside one actor's exclusive control can still be inaccurate or dependent on one mistaken source.

## What the Record Must Preserve

The clock chapter established what an anchor can protect: a commitment in a transaction history secured under Bitcoin's rules and proof-of-work assumptions. A publisher cannot replace it by editing a database. Someone must still keep the underlying file and make it discoverable.[^ch27-record]

Ownership of a source and control over every surviving record are different powers. Authors still hold keys and publish claims. Readers still choose sources and indexes. The aim is to preserve earlier versions that those readers can check without the original publisher's continuing approval.

Agents would need access to the records and a reason to use them. Verifying inclusion can be cheap compared with checking whether a claim describes the world accurately. A design that makes the first check easy has not solved the second, or ensured that anyone will perform it.

The next chapter sketches how to keep that examination possible across many sources. Its task is to connect records in ways that help a reader follow their dependencies and disagreements. Whether that improves correction remains to be tested.

[^ch27-record]: Satoshi Nakamoto, [*Bitcoin: A Peer-to-Peer Electronic Cash System*](https://bitcoin.org/bitcoin.pdf), §§3, 4, 11; [OpenTimestamps](https://opentimestamps.org/), description of timestamp proofs and calendar services. Anchoring supports a claim about prior existence under the relevant assumptions. It does not establish factual accuracy, independent observation, or the signer's personal expenditure.

[^ch27-muller]: H. J. Muller, [“The Relation of Recombination to Mutational Advance”](https://doi.org/10.1016/0027-5107(64)90047-8), *Mutation Research* 1 (1964), 2–9. The biological mechanism is an analogy here, not a theorem about software agents.

[^ch27-collapse]: Ilia Shumailov et al., [“AI models collapse when trained on recursively generated data”](https://www.nature.com/articles/s41586-024-07566-y), *Nature* 631 (2024), 755–759, with the journal's [March 21, 2025 correction](https://www.nature.com/articles/s41586-025-08905-3) to the parameters stated in its theoretical-intuition section.

[^ch27-accumulation]: Matthias Gerstgrasser et al., [“Is Model Collapse Inevitable? Breaking the Curse of Recursion by Accumulating Real and Synthetic Data”](https://arxiv.org/abs/2404.01413v2), version 2, April 29, 2024. Results apply to the examined settings, not every possible use of synthetic data.

[^ch27-builds]: Reproducible Builds, [definitions](https://reproducible-builds.org/docs/definition/), accessed September 7, 2026. Reproducibility and correctness are separate properties.
