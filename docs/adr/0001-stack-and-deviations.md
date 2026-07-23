# ADR 0001 — Stack and deviations from the plan

Status: accepted · Date: 2026-07-22

## Context

The approved plan specified a TypeScript monorepo on pnpm, with the book appendix
vendored verbatim as `docs/spec/appendix.md`. Building on the host revealed a few
realities worth recording.

## Decisions

1. **npm workspaces, not pnpm.** pnpm and corepack are not installed on the host;
   npm 11 ships with the pinned Node (25.8.1). npm workspaces keep the repo
   zero-friction to clone — no extra tool to install. If pnpm is later preferred,
   the workspace layout ports directly.

2. **Node-native TypeScript + built-in test runner.** Node 25 runs `.ts` sources
   directly (type-stripping) and provides `node --test`. So the core needs no
   build step, no `tsx`/`ts-node`, and no test framework. `tsconfig` sets
   `erasableSyntaxOnly` so the sources stay strip-compatible. `tsc --noEmit` is
   used only for type-checking.

3. **The appendix is referenced, not vendored.** The appendix is a chapter of a
   published book in an intentionally private repo. Copying its full text into a
   repo that may become public could republish content that is sold. Instead,
   `docs/spec/` points to the book as the normative source, and `docs/protocol/`
   holds this implementation's own byte-level engineering spec. A local copy can be
   dropped at `docs/spec/appendix.md` if desired; nothing references it by path.

4. **Audited crypto only.** `@noble/curves` (secp256k1 + BIP340 Schnorr, x-only
   keys; Cure53-audited 2025) and `@noble/hashes` (SHA-256). No hand-rolled
   cryptography. The RFC 6962 Merkle/consistency code is tree bookkeeping over the
   audited SHA-256 primitive.

## Consequences

- Clone-and-run is `npm install && npm test` on Node ≥ 23.6.
- The verifier remains isomorphic: the browser imports the same `@top/core`.
- Making the repo public does not ship the book's appendix text.
