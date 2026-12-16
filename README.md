# TOPOS — The Architecture of Thought

*Understanding as Structure. Thinking as Transformation. Intelligence as Reorganization.*

Is thinking a search through space, or a transformation of space itself?

TOPOS is a bilingual, local-first experimental playground. Its structural transformation hypothesis is a proposal to test. The simulations can refute claims about a specific algorithm and task. They cannot establish how people think.

## Run locally

Use Node 22.21 or a compatible newer release and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No credentials, backend, paid services or environment variables are required. Language and reduced-motion controls are in the header. The site uses local fonts.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run start -- -H 127.0.0.1 -p 3108
```

In a second terminal, run `npx playwright install chromium` once, then `npm run test:browser`. The browser suite uses a fresh profile and checks desktop and phone widths, interactions, persistence, the worker and downloads. Set `BROWSER_PATH` for an installed Chromium executable, `BASE_URL` for another origin or `READ_ONLY=1` to check just the routes. Set `TOPOS_NO_CACHE=1` on a build to skip webpack's disk cache.

Vercel can build the repository root with the Next.js preset and `npm run build`. To deploy from a linked checkout, run `vercel --prod` after confirming the intended account and project.

## First study

1. Open **Research → Hypotheses** through the footer or the experiment builder. Write a prediction and an observation that would contradict it. The seven preloaded proposals are editable.
2. In **Experiments**, select that hypothesis, a task family and your agents. Enter the starting seed. Choose **Agent only** for one condition or select a second value for noise, edge probability, budget or restructuring cost.
3. Run a batch. The results include unsuccessful and budget-exhausted trials. Inspect a row by selecting its seed. Scrub through expansions and check the returned path. Save a run to the notebook or export all trials as CSV or JSON.
4. Reload a batch from **Local history** and rerun the same setup. Compare the search trace, status, path and operation counts. IDs, timestamps and elapsed time vary. Changing a form field configures the next run. Existing results retain their original settings.
5. Use the **Notebook** for criticism, derivations, tagged observations and links. Preview equations with dollar delimiters. Save before navigating away. Reading notes in **Research Library** are saved automatically.

## Explore the laboratories

| Route | Experiment |
| --- | --- |
| `/lab/topology` | Edit a simple weighted graph, deform a boundary, solve a graph matching puzzle and inspect a zero-dimensional barcode. |
| `/lab/understanding` | Sweep edge probabilities, construct typed claims and test retrieval against an explicit answer key. |
| `/lab/abstraction` | Collapse selected vertices, map roles, compare feature sets on unseen examples and identify invariants. |
| `/lab/insight` | Solve the nine-dot puzzle or five constrained-choice tasks, request hints, replay actions and answer transfer questions. |
| `/lab/attention` | Sample a limited field, compare observation scopes and inspect a sampling agent in The Wrong Search Direction. |
| `/lab/meta-reasoning` | Run the same comparison engine available at `/research/experiments`. |
| `/lab/dynamics` | Compare two sigmoid activation trajectories under common noise and remove external input. |
| `/lab/sculptor` | Replay edits, inspect changes in invariants and save snapshots as observations. |

The home scene is a metaphor. A moving frame on a trefoil generates a particle surface. A separate graph connects its control points. Restart to see all eight stages at full duration. The theory page distinguishes topology, graph editing, cognitive hypotheses and alternative explanations.

## Computational methods

- **Graphs** use unique numeric vertex IDs. Surgery treats edges as undirected with positive weights. Ordered conceptual claims are recorded separately. Shortest paths use FIFO BFS or Dijkstra. Mean finite distance excludes disconnected pairs and self-pairs. Local clustering is zero for degree below two. Cycle rank treats the graph as a one-dimensional complex. Equal birth times in the union-find filtration are ordered by vertex ID. The small-graph bijection check ignores labels and weights. Above ten vertices, passing the signature check remains inconclusive.
- **Abstraction** discards internal edges and keeps the minimum weight of parallel edges. The chunking task checks which original weighted links at vertex 1 remain identifiable. Nearest-neighbor classification uses leave-one-out training scores and an independent 80-example test split. Repeated tuning on the same test set compromises its held-out status.
- **Arena** uses unit-weight undirected graphs. All agents receive the same public group labels, cues, goal, graph and work cap per condition. The hierarchical family uses clustered edges and a guaranteed backbone. The distractor family has three variants of each site and a matching across every connected site pair. Any variant of the final site is a goal. The evaluator checks original-world paths against an independent BFS optimum.
- **Policies** include fixed FIFO BFS or minimum-priority Dijkstra/A*, local cue priorities with fallback to path distance, group-level reverse BFS with original-state refinement, and heuristic meta-control. A* uses a conservative zero-at-goal, one-elsewhere bound. The meta policy checks the frontier every three expansions. It estimates avoided work from stagnation, repeat encounters, frontier size and mean degree, then subtracts the estimated compression cost and the configured fee. No policy is guaranteed to win.
- **Work** counts each enqueue, expansion, adjacency inspection, priority candidate, policy evaluation and scope switch. Preprocessing includes the fee, the scan of original edges, abstract expansions and abstract adjacency scans. Common environment setup, logging and external validation are excluded. This is a declared operation model. Runtime also depends on hardware and scheduling. The linear priority scan costs more than a heap. Cost is measured in hops, gap is excess hops and quality is the ratio of optimum to returned cost.
- **Reporting** uses sample standard deviation and paired means over available shared seeds. Missing paths have null cost, quality and gap. Success and work always include unsuccessful runs. Success intervals use the Wilson method assuming independent Bernoulli trials in each group. These are descriptive summaries. No significance test or automatic confirmation is performed. For at least five trials, the final seeds starting at zero-based index floor(0.8 × trials) are marked for evaluation. This is a declared split and cannot protect against manual tuning.

## Architecture and privacy

- `src/app` has App Router routes and responsive styles. `src/components` contains the workspaces, SVG/D3 graphs, Framer Motion transitions, Canvas renderers, KaTeX and Recharts views.
- `src/lib` holds generators, algorithms, models, measurement, statistical summaries and export functions. `src/workers/experiment.ts` yields between agent trials so batches can pause or stop. Cancel retains finished records. A trial that never started produces no observation.
- `src/data` holds bibliographic source links, hypotheses and route labels. `src/stores` persists research records using Zustand and browser localStorage under `topos.v1`. `src/tests` holds Vitest checks. `scripts/check.mjs` runs the production browser suite.
- No participant responses or notebook data are submitted to a server. Site assets are served by the host. External sources are opened on request. Browser storage is origin-specific, finite and unencrypted. Export regularly, especially before clearing site data or switching origins. Notebook previews disallow embedded images. Formal human-subjects research may require institutional ethics approval.

## Limits and planned work

The puzzle and attention modules are demonstrations. Their timing includes device and browser overhead. Practice previews can expose clues. Confidence is self-reported and action sequences cannot establish an insight experience. The attention policy has a declared candidate boundary. The global H is a simplified hierarchical stimulus. Dynamics illustrate properties of an update rule. Connectivity does not measure comprehension.

Planned extensions include higher-dimensional persistence, scalable exact matching, calibrated human-study protocols, richer puzzle editors, larger literature collections, durable high-volume storage, multi-session imports, and additional cost policies. Original paper titles and author names are preserved across interface languages.
