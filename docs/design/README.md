# Book companion: design and research

The book *Was Never About Money* introduces the problem, a concrete example, and the limits of the proposed record. This repository carries the detailed design and the implementation work.

## Read according to the question

- **What does the software currently encode?** Start with [protocol documentation](../protocol/) and its referenced source and tests. These describe the implemented v1 format.
- **What did the longer book proposal contain?** Read the [preserved v2.1 design snapshot](book-v2.1-323c668/README.md). It includes the Implementation Sketch and the four longer Part VI chapters before their extraction.
- **What does the existing example demonstrate?** Read the [September 7, 2026 audit](../reviews/2026-09-07-book-example.md), including negative results and remaining verification work.
- **Which design choices differ from the implementation?** The [specification map](../spec/README.md) separates implemented behavior, proposed changes, and open work.

The preserved book text is historical research context, not an instruction to reinterpret or rewrite existing signed records. In particular, the newer sketch and the implemented v1 construction differ in their genesis/log convention and signed fields. Future format changes need an explicit version and migration decision. No such change is made by this extraction.

The book and code have different release cycles. A narrative edit must not silently become a protocol amendment, and a passing test suite must not be presented as evidence that the wider institutional proposal works.
