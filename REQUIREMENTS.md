# TOPOS implementation and verification

This checklist tracks the supplied brief. The final section separates the explicit second phase from the current acceptance tests.

| Brief | Feature | Verification target |
| --- | --- | --- |
| 1–5 | Local, bilingual, responsive navigation and interactive emergence | All public paths, motion controls, language persistence and geometry vs adjacency |
| 6 | Mathematical proposal, competing explanations and limits | Theory content, live representation changes and working links |
| 7 | Deformation, surgery, isomorphism, zero-dimensional filtration | Graph tests, editable weights, signatures and barcodes |
| 8 | Connectivity experiments and semantic construction | Seeded sweeps, typed links, checked retrieval and transfer |
| 9 | Chunking, analogies, compression and invariant tasks | Round-trip graph recovery, role and link mapping, held-out classification |
| 10 | Six insight tasks and timeline | Puzzle-specific validators, state replay, attempt timing, hints and transfer |
| 11 | Budgeted observation and misleading local evidence | Local/global coverage, adaptive selection, glyphs, timed outcomes |
| 12–14 | Four agents, two environments, experiment builder and dynamics | Validated original paths, bounded operations, pairing, holdout, exports and worker controls |
| 15–17 | Registry, sources, notebook and typed idea graph | All 13 topics, links, revision history and browser storage |
| 18–19 | Thought Sculptor and optional discoveries | Constraint changes, activation, reweighting, comparison, replay and saved observations |
| 20–24 | Integrity, validation and delivery | TypeScript, lint, Vitest, production build, browser tests and public deployment |

The brief reserves higher-dimensional simplicial complexes and persistent homology for Phase 2. The current barcode is restricted to a weighted graph's component filtration. Testing an implementation cannot establish the cognitive hypothesis.

## Reproduce the checks

Follow [local setup](README.md#run-locally) with a production build. Type checking, linting, unit tests and the production build also run on Vercel before a release.

- `npm test` runs the graph, numerical, agent, puzzle and data checks in [src/tests](src/tests). These include independent path checks, operation caps, paired summaries and conditions in which restructuring loses.
- `npm run test:browser` checks the 15 public routes at 1366 and 390 pixels. [The base suite](scripts/check.mjs) edits a graph, solves the nine-dot puzzle, saves a falsifiable prediction, repeats a seeded batch, forces a budget failure and checks local records and exports.
- [The extended suite](scripts/workflows.mjs) solves the other five puzzles, compares matrix and graph snapshots, recomputes sweep means from the exported observations, checks the sample cap, links notes and evidence, and verifies that pausing, resuming and canceling a worker preserves completed rows. It also checks mobile navigation in Simplified Chinese with reduced motion enabled.
- To repeat the browser suite against the public release, set `BASE_URL=https://topos-orpin.vercel.app` before running it. The test uses an isolated Chromium profile. Its test notes and responses remain in that profile.

The layout checks cover Chromium at the listed viewport sizes. Timing and animation may vary across devices. No browser test constitutes a human-subject study.
