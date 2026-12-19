# TOPOS — The Architecture of Thought

**[Open the live laboratory](https://topos-orpin.vercel.app)** · [Persistent homology](https://topos-orpin.vercel.app/lab/topology#persistence) · [Run an experiment](https://topos-orpin.vercel.app/research/experiments) · [Research notebook](https://topos-orpin.vercel.app/research/notebook) · [Requirements and checks](REQUIREMENTS.md)

*Understanding as Structure. Thinking as Transformation. Intelligence as Reorganization.*

Is thinking a search through space, or a transformation of space itself?

TOPOS is a bilingual, local-first experimental playground. Its structural transformation hypothesis is a proposal to test. The simulations can refute claims about a specific algorithm and task. They cannot establish how people think.

## Research Center

| Phase | Workspace | What you can do |
| --- | --- | --- |
| 2 | [Persistent homology](https://topos-orpin.vercel.app/lab/topology#persistence) | Follow cycles through a filtration and inspect their representatives. |
| 3 | [Policy learning](https://topos-orpin.vercel.app/research/learning) | Train a policy selector and replay its held-out decisions against four baselines. |
| 4 | [Human studies](https://topos-orpin.vercel.app/research/studies) | Lock a prediction, pilot a balanced letter task and pool approved local session files. |
| 5 | [Analysis](https://topos-orpin.vercel.app/research/analysis) | Compare paired seeds, sessions or CSV rows with uncertainty estimates and multiple-testing correction. |
| 6 | [Collaboration](https://topos-orpin.vercel.app/research/team) | Exchange reviews and training configurations offline or through a private GitHub repository. |
| 7 | [Reports](https://topos-orpin.vercel.app/research/reports) | Compare separate datasets and export figures, tables and reproducible manuscripts. |

**[Reproducible benchmark](validation/README.md)** · [4,000 computed outcomes](validation/outcomes.csv) · [Test implementation](src/tests/benchmark.test.ts)

At the default 950-operation cap, both learned and fixed search solved all 400 held-out tasks. At a tighter cap of 350, learned search solved 124 of 200 and 123 of 200. Fixed search solved 136 and 133 respectively. The tighter cap was an exploratory follow-up to the ceiling effect. These findings apply to the specified simulations.

## Run locally

Use Node 26 (the current LTS release, matching Vercel's build runtime) and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Local workflows need no credentials, backend, paid services or environment variables. Only optional private board sync needs GitHub access. Language and reduced-motion controls are in the header. The site uses local fonts.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run start -- -H 127.0.0.1 -p 3108
```

In a second terminal, run `npx playwright install chromium` once, then `npm run test:browser`. The browser suite uses a fresh profile and checks desktop and phone widths, interactions, persistence, the worker and downloads. Set `BROWSER_PATH` for an installed Chromium executable, `BASE_URL` for another origin or `READ_ONLY=1` to check just the routes. Set `TOPOS_NO_CACHE=1` on a build to skip Turbopack's build cache.

Vercel builds the repository root with the Next.js preset. The build command in `vercel.json` runs type checking, linting and Vitest before compiling the production site. To deploy from a linked checkout, run `vercel --prod` after confirming the intended account and project.

## First study

1. Open **Research → Hypotheses** from any Research Center page. Write a prediction and an observation that would contradict it. The seven preloaded proposals are editable.
2. In **Experiments**, select that hypothesis, a task family and your agents. Enter the starting seed. Choose **Agent only** for one condition or vary noise, edge probability, budget, conversion cost, size, cluster count, cost weight or local probe count. Use **Control variables** to lock specific settings. The saved configuration and exported rows include those choices.
3. Run a batch. The results include unsuccessful and budget-exhausted trials. Inspect a row by selecting its seed. Scrub through expansions and check the returned path. Save a run to the notebook or export all trials as CSV or JSON.
4. Reload a batch from **Local history** and rerun the same setup. Compare the search trace, status, path and operation counts. IDs, timestamps and elapsed time vary. Changing a form field configures the next run. Existing results retain their original settings.
5. Use the **Notebook** for criticism, derivations, tagged observations and links. Preview equations with dollar delimiters. Save before navigating away. Reading notes in **Research Library** are saved automatically.

## Run a learning experiment

Open **Policy learning → Reproduce a benchmark**, select a seed and budget, then select **Train and evaluate**. You can also set a custom design. The contextual bandit sees the task family and graph size. In each context it tries unvisited candidates in order, then explores at rate ε or chooses the highest observed mean reward. Its 12 candidates include the four original policies, two additional local probe widths and six combinations of meta-control costs and widths.

Each training episode updates one candidate. Held-out evaluation freezes the model, selects among observed candidates and falls back to fixed search for unseen contexts. It uses new seeds from the starting seed plus the training count. The learned policy spends 13 operations on selection within the shared budget. Reward equals success plus 0.25 times path quality minus the configured penalty times the fraction of the budget spent. Failed runs contribute zero quality to reward. Training work is recorded separately.

Up to three browser workers evaluate 10,000 matched seeds per job, giving 50,000 outcomes. Stay on the page during computation. Pause and resume are in-memory operations. Cancel saves completed evaluation groups if any. Closing the page ends an active job. Use **Inspect and replay a seed** to recompute its five scores. CSV holds the raw scores, JSON includes the fitted model and learning curve, and JSONL expands each outcome to an experiment record with a unique ID, run creation time, versions, design, work and status.

## Pilot a participant study

1. In **Human studies**, enter the hypothesis, prediction, counterevidence, primary outcome, blocks, response limit and target session count. **Lock protocol** creates a new dated version and a SHA-256 fingerprint. The local lock provides no external timestamp or ethics clearance.
2. **Open participant session** presents voluntary participation, one practice item and timed responses by button or keyboard. Each block contains all eight combinations of cue, large letter and small letter in a seeded shuffle. The session records its order seed. Leaving the tab during a stimulus counts as a miss. Device and rendering delays can affect timing.
3. **Withdraw and discard** leaves no saved session. Responses stay in memory until the participant explicitly saves. The exported random session code supports later deletion on this device. Exported copies and archived aggregate reports persist separately. Keep the device profile and any response files private.
4. To combine results from approved devices, export the same locked protocol to each device before collection. Use **Import study data** to preview a protocol or a sessions JSON file and confirm the local merge. The importer checks the digest, consent flag, schedule, scoring and deadlines. It skips identical copies and rejects collisions atomically. Each file can hold up to 500 sessions and 6 MB. These checks cannot prove the authenticity of the responses.

This is piloting software. Formal studies may require institutional ethics review, study-specific consent and controlled equipment. Use one session per participant. TOPOS cannot detect the same person participating twice. No study participants were recruited for the software tests.

## Analyze, validate and export

**Analysis** accepts held-out or all Arena seeds, policy evaluations, one protocol's sessions or a local CSV. Use the exact header `unit,reference,candidate` and one unique code and two numbers per row. Empty fields and `NA` indicate missing values. Keep codes non-identifying. The parser accepts up to 10,000 rows, discards the codes and rejects duplicates.

Each contrast is candidate minus reference within complete pairs. A human-study pair compares incongruent and congruent trials within one session. Accuracy counts misses and latency uses correct responses only. Simulated failures remain in success and work comparisons. Quality and gap can be missing. The analysis reports pair counts, missingness, means, median differences, sample SD and paired standardized differences. With fewer than two pairs it suppresses inferential estimates.

The 95% [percentile bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html) resamples whole paired units. The two-sided [sign-flip test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html) uses the absolute mean and enumerates all sign patterns through 15 pairs. Larger samples use seeded draws and a plus-one correction. [Holm adjustment](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html) applies within each panel. Intervals are marginal. Inference assumes independent units and exchangeable labels within a pair under the null. Constant differences can produce misleading zero-width intervals. Repeated testing and optional stopping require separate consideration.

Archive a snapshot to **Reports**. The internal split uses half the locked target for studies or half the observed rows otherwise. Both blocks must have at least two units. **Compare a replication** accepts another compatible source, excludes overlapping simulation seed ranges and screens repeated CSV values even when reordered. Check independence and comparability separately. The archive includes methods, design, aggregate results and an input hash. Keep source data separately for reanalysis. Exports include Markdown, LaTeX, SVG, CSV, JSON and browser print/PDF. Use LuaLaTeX with appropriate fonts for non-Latin manuscript text.

## Collaborate privately

Use **Collaboration** to post under an alias, reply, record decisions and attach a training design for replication. **Export board** and **Merge board file** work offline. The board accepts up to 500 posts and 700 KB. Messages are free text. Keep names, tokens, participant data and confidential notes out of them.

For optional synchronization, use a dedicated private repository with the appropriate collaborators. Give a short-lived, repository-scoped token Contents read access to pull or write access to publish. Enter it only in the board's password field. Select **Pull and merge**, review the full board and confirm before publishing. TOPOS checks repository privacy again and writes `topos-board.json` via the [GitHub Contents API](https://docs.github.com/en/rest/repos/contents). A changed file revision requires another pull. The token goes directly to GitHub on request and is never saved by the application. **Disconnect** clears the input. GitHub retains commit history and authors. The public TOPOS source repository cannot be used as a private board.

## Explore the laboratories

| Route | Experiment |
| --- | --- |
| `/lab/topology` | Edit a simple weighted graph, deform a boundary, solve a graph matching puzzle and inspect the component barcode. The persistent homology tab also handles higher-dimensional filtrations. |
| `/lab/understanding` | Sweep edge probabilities, construct typed claims and test retrieval against an explicit answer key. |
| `/lab/abstraction` | Collapse selected vertices, map roles, compare feature sets on unseen examples and identify invariants. |
| `/lab/insight` | Try ten puzzles across six categories. Replay board states, review the action timeline and export measurements. |
| `/lab/attention` | Compare local, global and adaptive views. Identify letter patterns or motion, export frame samples and inspect the agent in The Wrong Search Direction. |
| `/lab/meta-reasoning` | Run the same comparison engine available at `/research/experiments`. |
| `/lab/dynamics` | Compare two trajectories under common noise, disconnect external input, inspect candidate periods and export the time series. |
| `/lab/sculptor` | Switch between a graph and its weighted matrix, spread activation, relax constraints, compare snapshots and save observations. |

The home scene is a metaphor. A moving frame on a trefoil generates a particle surface. A separate graph connects its control points. Restart to see all eight stages at full duration. The theory page distinguishes topology, graph editing, cognitive hypotheses and alternative explanations.

## Phase 2 — persistent homology

Open [Persistent homology](https://topos-orpin.vercel.app/lab/topology#persistence). The initial tetrahedron has an empty interior. Rotate the projection, then advance one event to fill it. The second Betti number changes from 1 to 0. Select an interval to jump to its birth, inspect a representative cycle and locate the simplex that ends the interval.

- **Examples** include a triangle filled later, the boundary of a tetrahedron and the boundary of a 4-simplex. The last example exhibits a class in H₃.
- **Graph surgery** supplies the current weighted graph. Compare edges alone with the clique complex, where a clique enters at its largest edge weight. The original **Persistent structure** tab still offers an independent union-find computation for H₀.
- **Point cloud** constructs a Vietoris–Rips filtration with the maximum pairwise Euclidean distance as each simplex's entry time. Each point is draggable. The exported coordinates use board units with 340 units per unit of distance.
- **Custom filtration** takes one row per simplex, starting with its nonnegative time followed by distinct, positive, one-based vertex IDs. Missing faces are added at their earliest coface. Duplicate simplices and explicitly inconsistent times produce an error.

Try these four lines. They make a loop at time 0.4 that disappears at time 1.

```text
0 1 2
0 2 3
0.4 1 3
1 1 2 3
```

The [worker](src/workers/persistence.ts) uses [sparse boundary-matrix reduction](src/lib/persistence.ts) over 𝔽₂. It sorts by time, dimension and vertex IDs, retaining change-of-basis columns for unpaired cycles and reduced boundaries for paired cycles. Intervals include birth and exclude death. Pairs of zero duration are counted separately. The algorithm follows the [standard reduction method](https://doi.org/10.1140/epjds/s13688-017-0109-5).

The barcode, birth–death plot and interval table display the same data. Hₖ uses boundaries from dimension k + 1. The 2D projection shows vertices, edges and faces. Use the simplex table for higher dimensions. Graph clique and point-cloud calculations offer H₀ through H₄, custom inputs through H₁₂. Local limits of 60 vertices, 8,192 simplices, 250,000 input characters and 30 million sparse entries in column additions bound the calculation. Inputs that exceed those limits display an error.

CSV uses one-based vertex numbers and `inf` for classes surviving the final event. JSON includes the input, algorithm version, ordered cells, representative cycles, threshold and Betti numbers. Its indices are zero-based and `null` means an infinite endpoint. Save an observation to keep the chosen interval and source in the notebook.

## Computational methods

- **Graphs** use unique numeric vertex IDs. Surgery treats edges as undirected with positive weights. Ordered conceptual claims are recorded separately. Shortest paths use FIFO BFS or Dijkstra. Mean finite distance excludes disconnected pairs and self-pairs. Local clustering is zero for degree below two. Cycle rank treats the graph as a one-dimensional complex. Equal birth times in the union-find filtration are ordered by vertex ID. The small-graph bijection check ignores labels and weights. Above ten vertices, passing the signature check remains inconclusive.
- **Abstraction** discards internal edges and keeps the minimum weight of parallel edges. The chunking task checks which original weighted links at vertex 1 remain identifiable. Nearest-neighbor classification uses leave-one-out training scores and an independent 80-example test split. Repeated tuning on the same test set compromises its held-out status.
- **Arena** uses unit-weight undirected graphs. All agents receive the same public group labels, cues, goal, graph and work cap per condition. The hierarchical family uses clustered edges and a guaranteed backbone. The distractor family has three variants of each site and a matching across every connected site pair. Any variant of the final site is a goal. The evaluator checks original-world paths against an independent BFS optimum.
- **Policies** include fixed FIFO BFS or minimum-priority Dijkstra/A*, local cue priorities with fallback to path distance, forward BFS over the group graph followed by original-state refinement, and heuristic meta-control. A* uses a conservative zero-at-goal, one-elsewhere bound. Local attention scans a bounded number of candidates. Global attention examines the full frontier. Before switching representations, the meta policy checks every three expansions. It estimates avoided work from stagnation, repeat encounters, frontier size and growth, and mean degree. It subtracts λ times the estimated cost of changing representations, including the configured fee. Positive estimates trigger one attempt. The estimate is a heuristic. No policy is guaranteed to win.
- **Work** counts each enqueue, expansion, adjacency inspection, priority candidate, policy evaluation and scope switch. Preprocessing includes the fee, the scan of original edges, abstract search and route reconstruction. When a real edge contradicts the optional adjacent-group assumption, restoring the deferred links incurs additional work. Each group on the route is searched for a crossing to the next group. Earlier work remains charged if a policy switches or falls back. Common environment setup, logging and external validation are excluded. This is a declared operation model. Runtime also depends on hardware and scheduling. The linear priority scan costs more than a heap. Cost is measured in hops, gap is excess hops and quality is the ratio of optimum to returned cost.
- **Observation** logs focus, diameter, scope and sample count at each displayed tick during a trial. The 12 Hz sampling clock can skip ticks on slower devices. Preview and measured trials use different seeds. Local letter samples show individual H or E characters. A global sample shows the large pattern with the same upper bound on samples.
- **Arena reporting** uses sample standard deviation and paired means over available shared seeds. Missing paths have null cost, quality and gap. Success and work always include unsuccessful runs. Success intervals use the Wilson method assuming independent Bernoulli trials in each group. These summaries are descriptive. The separate Analysis workspace runs paired tests on request. No test automatically changes hypothesis status. For at least five trials, the final seeds starting at zero-based index floor(0.8 × trials) are marked for evaluation. This is a declared split and cannot protect against manual tuning.

## Architecture and privacy

- Vercel production builds use Web Analytics for public page views. The filter excludes query parameters, URL fragments, unrecognized paths and custom events. Local and preview builds omit analytics.
- `src/app` has App Router routes and responsive styles. `src/components` contains the workspaces, SVG/D3 graphs, Framer Motion transitions, Canvas renderers, KaTeX and Recharts views.
- `src/lib` holds generators, algorithms, models, measurement, statistical summaries and export functions. `src/workers/experiment.ts` yields between agent trials so batches can pause or stop. Cancel retains finished records. A trial that never started produces no observation.
- `src/data` holds bibliographic source links, hypotheses and route labels. `src/stores` persists research records using Zustand and browser localStorage under `topos.v1`. The IndexedDB database `topos-research` stores policy runs, locked protocols, sessions, reports and board posts separately. `src/tests` holds Vitest checks. `scripts/check.mjs` runs the production browser suite.
- The application keeps participant responses and notebooks local. Optional board synchronization transfers only the posts and attached training configurations reviewed by the user. Site assets are served by the host. External sources are opened on request. Browser storage is origin-specific, finite and unencrypted. Export regularly, especially before clearing site data or switching origins. Notebook previews disallow embedded images. Formal human-subjects research may require institutional ethics approval.

## Limits and planned work

The puzzle and attention modules are demonstrations. Their timing includes device and browser overhead. Practice previews can expose clues. Confidence is self-reported and action sequences cannot establish an insight experience. The attention policy has a declared candidate boundary. The hierarchical letters are simplified stimuli. Dynamics illustrate properties of an update rule. Connectivity does not measure comprehension.

The persistence tool uses one filtration parameter and coefficients modulo two. Potential research extensions include scalable exact matching, calibrated human-study protocols, a larger literature index and durable high-volume storage. Original paper titles and author names are preserved across interface languages.
